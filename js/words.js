/* The two languages of the page and of the finished video. The English text in the code is the key, and tr() gives it in the
   chosen language. Digits stay 0 to 9 in both. A text without a translation is shown in English and named in the console */
const Words = {
  now: "en",
  names: { en: "English", ar: "العربية" },
  ar: {
    /* in the video */
    Nobody: "لا أحد",
    speaking: "يتحدث",
    Blink: "رمشة",
    Yaw: "أفقي",
    Pitch: "رأسي",
    Speed: "السرعة",
    Held: "الثبات",
    "{0}°/s": "{0}°/ث",
    "{0} s": "{0} ث",
    "{0} min": "{0} د",

    /* the opening screen */
    "Gaze tracker": "متتبّع النظرات",
    "Eye colour": "لون العين",
    Language: "اللغة",
    Cancel: "إلغاء",
    "Start over": "البدء من جديد",
    "Sure?": "متأكد؟",
    "What are you looking at?": "إلى أين تنظر؟",
    "Upload an interview and see where every glance lands.": "ارفع مقابلة وشاهد أين تقع كل نظرة.",
    Start: "ابدأ",

    /* the file */
    "Upload the video": "ارفع الفيديو",
    "An interview, or any clip with clear faces. It stays on your device.": "مقابلة، أو أي مقطع وجوهه واضحة. يبقى على جهازك.",
    "Choose a file": "اختر ملفًا",
    "Or drop it anywhere. MP4 and MOV files read fastest.": "أو أفلته في أي مكان هنا. ملفات MP4 و MOV هي الأسرع.",
    "This browser can't read that file. Convert it to MP4 (H.264) and try again.":
      "المتصفح لا يستطيع قراءة هذا الملف. حوّله إلى MP4 (H.264) وحاول مرة أخرى.",
    "The tracker couldn't start here. Try an up-to-date Chrome or Edge.":
      "لم يبدأ المتتبّع هنا. جرّب إصدارًا حديثًا من Chrome أو Edge.",

    /* how much of it */
    "How much of the video": "مقدار القراءة من الفيديو",
    "How much should it read?": "كم نقرأ من الفيديو؟",
    "Your video is {0} long": "مدة الفيديو {0}",
    "Play this part": "تشغيل هذا الجزء",
    "Start of the part": "بداية الجزء",
    "End of the part": "نهاية الجزء",
    "Full video": "الفيديو كامل",
    "First 30 seconds": "أول 30 ثانية",
    "Choose a part": "جزء محدد",
    "Drag the two ends": "اسحب الطرفين",
    "{0} to {1}": "من {0} إلى {1}",
    "Full video, {0}": "الفيديو كامل، {0}",
    From: "من",
    To: "إلى",
    "From, minutes and seconds": "من، بالدقائق والثواني",
    "To, minutes and seconds": "إلى، بالدقائق والثواني",
    "{0} selected": "المحدد {0}",
    ", about {0} to read": "، وقراءته نحو {0}",
    ". Long parts take a while to read.": ". الأجزاء الطويلة تحتاج وقتًا أطول.",
    "Another video": "فيديو آخر",
    Back: "رجوع",
    "Start reading": "ابدأ القراءة",

    /* reading */
    "Reading the video": "قراءة الفيديو",
    "Loading the tracker": "تحميل المتتبّع",
    "Reading the eyes": "قراءة العيون",
    "Drawing the lines": "رسم الخطوط",
    "Looking for a face": "البحث عن وجه",
    "About {0} s left": "باقي نحو {0} ث",
    "Almost done": "أوشك على الانتهاء",

    /* the result */
    Play: "تشغيل",
    Pause: "إيقاف مؤقت",
    "Play from the start": "التشغيل من البداية",
    "Video position": "موضع الفيديو",
    Style: "الشكل",
    "Full screen": "ملء الشاشة",
    "Exit full screen": "الخروج من ملء الشاشة",
    Exit: "خروج",
    "Looking at someone in the picture": "ينظر إلى شخص معه في اللقطة",
    "Looking at nobody there": "لا ينظر إلى أحد منهم",
    "One person, no line": "شخص واحد، بلا خط",
    "No clear face in this clip. Choose another part or try another video.":
      "لا يوجد وجه واضح في هذا المقطع. اختر جزءًا آخر أو جرّب فيديو آخر.",
    "Everyone who looks at another person in the picture gets a line. Click a face to follow only that one.":
      "كل من ينظر إلى شخص معه في اللقطة يظهر له خط. اضغط على وجه لمتابعته وحده.",
    "Nobody shares the picture with someone else here, so there is no line. Choose a part that shows two people together.":
      "لا توجد هنا لقطة تجمع شخصين، لذلك لا يظهر خط. اختر جزءًا يظهر فيه شخصان معًا.",
    "The analysis failed. Try again.": "تعذّر التحليل. حاول مرة أخرى.",
    "Make the video": "أنشئ الفيديو",
    "New video": "فيديو جديد",
    Preparing: "جارٍ التجهيز",
    "Making it {0}%": "جارٍ الإنشاء \u2066{0}%\u2069",
    "Drawing every frame.": "نرسم كل لقطة.",
    "Keep this page in view while it records.": "أبقِ هذه الصفحة ظاهرة أثناء التسجيل.",
    "Save video": "احفظ الفيديو",
    "Your video is ready.": "الفيديو جاهز.",
    "Video saved to your downloads.": "حُفظ الفيديو في مجلد التنزيلات.",
    "Recording failed. Try again.": "تعذّر التسجيل. حاول مرة أخرى.",

    /* the choices beside it */
    Follow: "المتابَعة",
    Everyone: "الكل",
    Line: "الخط",
    Boxes: "الصناديق",
    Show: "إظهار",
    Clip: "المقطع",
    Change: "تغيير",
    Hazel: "عسلي",
    Steel: "فولاذي",
    Moss: "أخضر",
    Umber: "بني",
    White: "أبيض",
    Amber: "كهرماني",
    Sage: "أخضر فاتح",
    Coral: "مرجاني",
    Dark: "داكن",
    Light: "فاتح",
    Clear: "شفاف",
    Solid: "متصل",
    Dotted: "منقّط",
    "Dot only": "نقطة فقط",
    Fine: "رفيع",
    Medium: "متوسط",
    Bold: "عريض",
    "Eyes box": "صندوق العينين",
    "Measurements box": "صندوق القياسات",
    "Face marks": "إطار الوجه",
    "Direction is estimated from the irises and the turn of the head. The percentages are likelihoods.":
      "الاتجاه تقدير من القزحيتين ودوران الرأس، والنسب احتمالات.",
  },
  /* people are lettered in English and numbered in Arabic. n counts from 0 */
  person: (n) => (Words.now === "ar" ? "شخص " + (n + 1) : "Person " + (n < 26 ? String.fromCharCode(65 + n) : n + 1)),
  /* while reading: how many faces there are, and where the followed one looks */
  faces(n, side) {
    if (Words.now === "ar") {
      const to = { ahead: "الأمام", left: "اليسار", right: "اليمين", down: "الأسفل", up: "الأعلى" };
      return (
        (n === 1 ? "وجه واحد" : n === 2 ? "وجهان" : n + (n < 11 ? " وجوه" : " وجهًا")) + (side ? "، والنظر إلى " + to[side] : "")
      );
    }
    return n + (n > 1 ? " faces" : " face") + (side ? ", looking " + side : "");
  },
};
const tr = (s, ...values) => {
  let t = s;
  if (Words.now === "ar") {
    t = Words.ar[s];
    if (!t) {
      console.warn("No Arabic for:", s);
      t = s;
    }
  }
  return t.replace(/\{(\d)\}/g, (_, i) => values[i]);
};
