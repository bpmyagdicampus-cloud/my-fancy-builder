# BATCH 11 — Home क्यालेन्डर सुधार

GitHub मा यी ५ फाइल (src फोल्डरभित्रको सोही बाटोमा) replace गरेर commit गर्नुहोस्। SQL चलाउनु पर्दैन।

- `src/components/home/BsMonthCalendar.tsx` — क्यालेन्डर नयाँ रूपमा
- `src/lib/bs.ts` — नेपाली महिना/वार/अङ्क (`BS_MONTHS_NE`, `WEEKDAYS_NE`, `npDigits`) थपियो
- `src/lib/month-calendar.ts` — AD महिना/गते हेल्पर (`adMonthRange`, `adDayLabel`) थपियो
- `src/routes/index.tsx` — Setup को Weekly holidays क्यालेन्डरमा पठाइन्छ
- `src/test/month-calendar.test.ts` — ३ नयाँ test

## के बदलियो
- शीर्षक: `मंसिर २०८३` र तल सानो `Nov/Dec 2026`
- वारको पङ्क्ति टेबल हेडर (निलो, सेतो अक्षर, ठूलो फन्ट), नेपाली वार (मोबाइलमा छोटो: आइत, सोम…)
- गते नेपाली अङ्कमा (१, २, ३…); तल दायाँ सानो अक्षरमा AD गते (महिनाको १ गते वा AD १ मा `Dec 1`)
- Weekly holidays मा चुनिएका सबै दिन (आइतबार पनि) हेडर र गतेमा रातो
- गते नभएका खाली ठाउँ हल्का खैरो/कालो
