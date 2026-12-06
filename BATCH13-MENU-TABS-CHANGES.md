# BATCH 13 — सबै सब-मेनु झुन्डिने (hanging) + खोलेका पेज ट्याबमा

GitHub मा यी १४ फाइल (`src` भित्रको सोही बाटोमा) replace/थपेर commit गर्नुहोस्। SQL चलाउनु पर्दैन।
Batch 11 र 12 का फाइलसँग यी नमिसिने (अलग) छन्।

## नयाँ फाइल
- src/components/app/OpenTabsBar.tsx, src/lib/open-tabs.ts — खोलेका पेजहरूको ट्याब पट्टी
- src/test/open-tabs.test.ts, src/test/menu-subs.test.ts — परीक्षण

## बदलिएका फाइल
AppNav.tsx, Shell.tsx, ui.tsx, access.ts, AccessDialog.tsx, account.tsx, admin.tsx, setup.tsx, students.tsx, years.tsx

## के बदलियो
- मेनु तल सब-मेनु झुन्डिन्छ: माउस लैजाँदा, क्लिक गर्दा, वा ट्याबलेटमा पहिलो छुँदा
- छुटेका सब-मेनु थपिए (पेजमा देखिने क्रममै):
  - Setups: Weekly Holidays; "Students" शीर्षकमुनि Add/Pull, Student List, Remove Wrong Students, Upgrade a Whole Class; "Academic years" शीर्षकमुनि Academic Years, Start New Academic Year, Class Subjects
  - Admin: User Accounts & Roles, Academic Year Control, Popup Notices
  - Daily Diary: Add / Pull Students
  - प्रोफाइल फोटो (मेरो खाता) मुनि: View Profile, Change Password, Change Theme
  - FY बटन मुनि: शैक्षिक वर्षका तीन खण्ड
- Students, Years, Admin, Account पेज अब ट्याब भएका पेज बने (सब-मेनु क्लिक गर्दा सोही खण्ड खुल्छ)
- Setups मा "Profile & Campus" बाट "Weekly holidays" छुट्टै ट्याब भयो ("All" मा अझै सबै देखिन्छ)
- मेनु खोज्ने बाकसमा नयाँ सब-मेनु पनि आउँछन् (कुन मेनुअन्तर्गत हो भनेर पनि देखिन्छ)
- पुराना पहुँच (Access) नियम भएका शिक्षकले Students/Years/Account का नयाँ सब-मेनु स्वतः पाउँछन्
