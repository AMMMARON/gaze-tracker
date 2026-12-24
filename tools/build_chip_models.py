"""Makes models/chip_models.bin from models/face_landmarker.task.

The three networks inside Google's face_landmarker.task (find a face, 478 points on it, the look of the eyes) take one
picture at a time. This writes the same networks again with room for eight pictures at once, which is what makes the
graphics chip fast. Only the sizes written in the files change; no weight is touched.

    python tools/build_chip_models.py            writes models/chip_models.bin
    python tools/build_chip_models.py --check    only compares with the file that is there

Needs Python 3 and nothing else. The result is already in the repository: run this only after changing the model.
"""

import pathlib
import struct
import sys
import zipfile

MODELS = pathlib.Path(__file__).resolve().parent.parent / "models"
BATCH = 8
CONCAT, RESHAPE, STRIDED_SLICE = 2, 22, 45
DEQUANTIZE = 6


def read(b, at, kind="<I"):
    return struct.unpack_from(kind, b, at)[0]


class Table:
    """Just enough of a FlatBuffers reader for the .tflite format."""

    def __init__(self, b, at):
        self.b, self.at = b, at
        self.fields = at - read(b, at, "<i")
        self.size = read(b, self.fields, "<H")

    def offset(self, i):
        k = 4 + 2 * i
        return read(self.b, self.fields + k, "<H") if k < self.size else 0

    def vector(self, i):
        """where the items start, and how many there are"""
        o = self.offset(i)
        if not o:
            return None, 0
        a = self.at + o
        a += read(self.b, a)
        return a + 4, read(self.b, a)

    def tables(self, i):
        a, n = self.vector(i)
        return [Table(self.b, a + 4 * k + read(self.b, a + 4 * k)) for k in range(n)] if n else []

    def ints(self, i):
        a, n = self.vector(i)
        return [read(self.b, a + 4 * k, "<i") for k in range(n)] if n else []

    def number(self, i, kind="<i", default=0):
        o = self.offset(i)
        return read(self.b, self.at + o, kind) if o else default


class Net:
    def __init__(self, data):
        self.b = bytearray(data)
        self.model = Table(self.b, read(self.b, 0))
        self.buffers = self.model.tables(4)
        self.codes = [c.number(3) or c.number(0, "<b") for c in self.model.tables(1)]
        self.graph = self.model.tables(2)[0]
        self.tensors = self.graph.tables(0)
        self.steps = self.graph.tables(3)

    def code(self, step):
        return self.codes[step.number(0)]

    def constant(self, tensor):
        """where the fixed values of a tensor are, and how many bytes"""
        return self.buffers[self.tensors[tensor].number(2)].vector(0)

    def set(self, at, value):
        struct.pack_into("<i", self.b, at, value)

    def widen(self, tensor):
        """first size of a tensor: 1 becomes BATCH"""
        a, n = self.tensors[tensor].vector(0)
        if n and read(self.b, a, "<i") == 1:
            self.set(a, BATCH)
        a, n = self.tensors[tensor].vector(7)
        if n and read(self.b, a, "<i") in (-1, 1):
            self.set(a, BATCH)

    def widen_constant(self, tensor):
        """a reshape or a cut that names the first size"""
        a, n = self.constant(tensor)
        if n and read(self.b, a, "<i") == 1:
            self.set(a, BATCH)

    def flowing(self):
        """every tensor that depends on the picture"""
        made = set(self.graph.ints(1))
        for s in self.steps:
            if any(i in made for i in s.ints(1) if i >= 0):
                made.update(s.ints(2))
        return made


def simple(data):
    """the face finder and the face points: sizes only"""
    net = Net(data)
    for s in net.steps:
        if net.code(s) == RESHAPE:
            for i in [i for i in s.ints(1) if i >= 0][1:]:
                net.widen_constant(i)
    for i in net.flowing():
        net.widen(i)
    return bytes(net.b)


def look(data):
    """the look of the eyes: it also joins a fixed row to every picture, and ends by dropping a size of 1"""
    net = Net(data)
    b, made = net.b, net.flowing()
    joined = []
    for s in net.steps:
        if net.code(s) == CONCAT:
            joined = [i for i in s.ints(1) if i not in made]
    last = net.steps[-1]
    assert net.code(last) == STRIDED_SLICE
    before, after = last.ints(1)[0], last.ints(2)[0]
    for i in made - {after}:
        net.widen(i)
    # the fixed row: BATCH copies of it, put at the end of the file
    source = [s.ints(1)[0] for s in net.steps if net.code(s) == DEQUANTIZE and s.ints(2)[0] == joined[0]]
    for i in joined + source:
        net.widen(i)
    row = (source or joined)[0]
    a, n = net.constant(row)
    raw = bytes(b[a : a + n])
    while len(b) % 16 != 12:
        b.append(0)
    new = len(b)
    b += struct.pack("<I", n * BATCH) + raw * BATCH
    buffer = net.buffers[net.tensors[row].number(2)]
    at = buffer.at + buffer.offset(0)
    struct.pack_into("<I", b, at, new - at)
    done = set()
    for s in net.steps[:-1]:
        inputs = s.ints(1)
        if net.code(s) == RESHAPE and len(inputs) > 1:
            i = inputs[1]
        elif net.code(s) == STRIDED_SLICE:
            i = inputs[2]
        else:
            continue
        if i not in done:
            done.add(i)
            net.widen_constant(i)
    # the last step is left out: the step before it is the result
    a, n = net.graph.vector(3)
    struct.pack_into("<I", b, a - 4, n - 1)
    net.set(net.graph.vector(2)[0], before)
    for signature in net.model.tables(7):
        for x in signature.tables(1):
            if x.offset(1):
                struct.pack_into("<I", b, x.at + x.offset(1), before)
    return bytes(b)


def main():
    with zipfile.ZipFile(MODELS / "face_landmarker.task") as z:
        parts = [
            simple(z.read("face_detector.tflite")),
            simple(z.read("face_landmarks_detector.tflite")),
            look(z.read("face_blendshapes.tflite")),
        ]
    parts = [p + bytes(-len(p) % 16) for p in parts]
    made = struct.pack("<4I", *map(len, parts), 0) + b"".join(parts)
    target = MODELS / "chip_models.bin"
    if "--check" in sys.argv:
        same = target.exists() and target.read_bytes() == made
        print("OK  chip_models.bin matches" if same else "DIFFERENT  chip_models.bin does not match")
        sys.exit(0 if same else 1)
    target.write_bytes(made)
    print(f"wrote {target} ({len(made)} bytes)")


main()
