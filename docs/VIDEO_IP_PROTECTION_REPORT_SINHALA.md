# SENU Learning Academy — වීඩියෝ දේශන සහ බුද්ධිමය දේපළ ආරක්ෂණ වාර්තාව
**Video Lecture & Intellectual Property (IP) Protection Report**

- **ආයතනය:** Senu Cabs & Tours
- **පද්ධතිය:** SENU Learning Academy (`academy.senutours.lk`)
- **අරමුණ:** ආයතනයේ පුහුණු දේශන (Lectures) පිටස්තර පුද්ගලයින් අතට පත්වීම, Share කිරීම සහ Download කිරීම වැළැක්වීම සඳහා සුදුසුම වීඩියෝ සත්කාරක (Video Hosting) සහ ආරක්ෂණ ක්‍රමවේදය තෝරාගැනීම.
- **තත්ත්වය:** කළමනාකාරීත්වයේ තීරණය සඳහා (Pending Owner Decision — කිසිදු ගෙවීමක් හෝ සේවාවක් තවම ආරම්භ කර නොමැත).

---

## 1. සාරාංශය (Executive Summary)

දැනට පරීක්ෂණ මට්ටමේදී (Testing) **YouTube Unlisted** වීඩියෝ භාවිතා කළද, ආයතනයේ වටිනා දැනුම සහ දේශන (Intellectual Property / Proprietary Lectures) ආරක්ෂා කරගැනීම සඳහා YouTube සුදුසු නොවේ.

**හේතුව:** YouTube වීඩියෝවක ඇති YouTube Logo එක, "Watch on YouTube" බොත්තම, සහ Share Link එක සම්පූර්ණයෙන් ඉවත් කිරීම YouTube නීති (Terms of Service) මගින් තහනම් කර ඇති අතර, Unlisted Link එකක් ලබාගත් ඕනෑම අයෙකුට එය පිටස්තර අය සමඟ බෙදාගැනීමට (Share) හා Download කිරීමට හැකියාව පවතී.

මේ සඳහා ලෝකයේ වෘත්තීය LMS පද්ධති භාවිතා කරන **Private Video Hosting + Domain Lock + Encrypted Streaming + Dynamic Student Watermark** ක්‍රමවේදය වෙත මාරු වීම නිර්දේශ කෙරේ.

---

## 2. YouTube Unlisted භාවිතයේ ඇති ප්‍රධාන සීමාවන් (Why YouTube Is Not Suitable for Private IP)

1. **YouTube Logo සහ Branding ඉවත් කළ නොහැක:**
   - Google/YouTube ආයතනය 2023 වසරේදී `modestbranding` පහසුකම සම්පූර්ණයෙන් ඉවත් කර ඇත.
   - Embedded Player එකේ YouTube Logo එක, වීඩියෝවේ නම සහ "Watch on YouTube" බොත්තම සඟවා තැබීම YouTube Terms of Service උල්ලංඝනය කිරීමකි.
2. **Link එක පහසුවෙන් Share කළ හැක:**
   - "Unlisted" යනු "Private" නොවේ. Unlisted වීඩියෝවක URL එක දන්නා ඕනෑම පිටස්තර අයෙකුට LMS එකට Login නොවී වීඩියෝව නැරඹිය හැක.
3. **Download කිරීම වැළැක්විය නොහැක:**
   - YouTube Link එකක් ලැබුණු විගස සාමාන්‍ය YouTube Downloader වෙබ් අඩවි හෝ Apps මගින් සම්පූර්ණ වීඩියෝවම Download කළ හැක.
4. **Domain Lock නොමැත:**
   - වීඩියෝව `academy.senutours.lk` තුළ පමණක් Play වන ලෙස සීමා කිරීමට YouTube හි පහසුකමක් නොමැත.

---

## 3. සුදුසු විකල්ප විසඳුම් සංසන්දනය (Comparison of Real IP Protection Solutions)

> **සටහන:** පහත දැක්වෙන මිල ගණන් දළ ඇස්තමේන්තු (Approximate Estimates) වේ. කිසිදු සේවාවක් මිලදී ගැනීමට පෙර අදාළ නිල වෙබ් අඩවියෙන් වත්මන් මිල ගණන් තහවුරු කරගත යුතුය.

| නිර්ණායකය (Criteria) | විසඳුම A: **Bunny.net Stream** *(නිර්දේශිත)* | විසඳුම B: **Cloudflare R2 + Custom Player** *(Free Tier)* | විසඳුම C: **Cloudflare Stream** | විසඳුම D: **Vimeo Standard / Pro** |
| :--- | :--- | :--- | :--- | :--- |
| **දළ මාසික වියදම** | ~\$1 – \$5 / මාසයකට *(Pay-as-you-go)* | **\$0 (10 GB දක්වා නොමිලේ)** | ~\$5 / මාසයකට *(මිනිත්තු 1,000කට)* | ~\$12 – \$20 / මාසයකට |
| **YouTube / Third-Party Logo** | **නැත** (100% SENU Player) | **නැත** (100% SENU Player) | **නැත** (100% SENU Player) | **නැත** (Hide කළ හැක) |
| **Share බොත්තම ඉවත් කිරීම** | **ඔව් (100%)** | **ඔව් (100%)** | **ඔව් (100%)** | **ඔව් (100%)** |
| **Domain Lock (`academy.senutours.lk` පමණි)** | **ඔව් (100%)** | **ඔව් (Auth-Gated)** | **ඔව් (100%)** | **ඔව් (100%)** |
| **Download වැළැක්වීම** | **ඉතා ඉහළයි** (HLS Encryption + Signed Expiring URLs) | **මධ්‍යමයි** (Download බොත්තම සඟවයි; HLS නැත) | **ඉතා ඉහළයි** (HLS + Signed Tokens) | **ඉහළයි** (Domain Lock + HLS) |
| **Student LMS ID Watermark** | **ඔව්** (LMS Player තුළ දැමිය හැක) | **ඔව්** (LMS Player තුළ දැමිය හැක) | **ඔව්** (LMS Player තුළ දැමිය හැක) | **ඔව්** (LMS Player තුළ දැමිය හැක) |
| **ශ්‍රී ලංකාවේ වේගය (Streaming Speed)** | ඉතා වේගවත් (Global CDN + Auto Quality 360p/720p/1080p) | හොඳයි (Single MP4 file — Auto quality නැත) | ඉතා වේගවත් (Global CDN + Auto Quality) | ඉතා වේගවත් |

---

## 4. එක් එක් විසඳුම පිළිබඳ විස්තරය

### විසඳුම A — Bunny.net Stream (වඩාත්ම සුදුසු සහ ලාභදායී විසඳුම)
ලෝකයේ බොහෝ වෘත්තීය අධ්‍යාපන ආයතන සහ LMS පද්ධති භාවිතා කරන වඩාත්ම සාර්ථක ක්‍රමයයි:
- **සම්පූර්ණයෙන්ම Private:** වීඩියෝව කිසිදු YouTube හෝ පොදු වෙබ් අඩවියක දිස් නොවේ.
- **Domain Lock:** `academy.senutours.lk` වෙබ් අඩවිය තුළ පමණක් Play වන ලෙස අගුළු දමයි. Link එක කොපි කර වෙනත් බ්‍රවුසරයක හෝ වෙබ් අඩවියක දැම්මද Play නොවේ.
- **HLS Encryption + Token Authentication:** වීඩියෝව තනි ගොනුවක් ලෙස නොව කුඩා Encrypted කොටස් (HLS chunks) ලෙස Stream වන අතර, සෑම සිසුවෙකුටම තාවකාලිකව කල් ඉකුත් වන (Expiring) රහස් Token එකක් හරහා පමණක් වීඩියෝව ලබා දේ.
- **ඉතා අඩු වියදම:** අවම ගාස්තුව මාසයකට \$1 පමණ සිට ආරම්භ වන අතර, භාවිතා කරන ප්‍රමාණයට පමණක් ගෙවීම් සිදු කෙරේ.

### විසඳුම B — Cloudflare R2 + Custom Private Video Player (මුදල් වියදම් නොකර ආරම්භ කිරීමට)
- මේ මොහොතේ කිසිදු මාසික ගෙවීමක් නොකර ආරම්භ කිරීමට අවශ්‍ය නම්, **Cloudflare R2** හි නොමිලේ ලැබෙන **10 GB Storage** (Egress / Bandwidth ගාස්තු \$0) භාවිතා කළ හැක.
- වීඩියෝ MP4 ගොනු Private Bucket එකක තැන්පත් කර, SENU Learning Academy තුළම සාදන ලද Custom HTML5 Player එකකින් (YouTube logo/share නොමැතිව, Download බොත්තම සඟවා, Student Watermark සමඟ) Play කළ හැක.
- **සීමාව:** තාක්ෂණික දැනුම ඇති පුද්ගලයෙකුට Browser Developer Tools හරහා MP4 stream එක සොයාගැනීමේ හැකියාව Bunny Stream (HLS Encryption) වලට වඩා වැඩිය.

### විසඳුම C & D — Cloudflare Stream / Vimeo
- ඉතා ඉහළ ආරක්ෂාවක් සහිත වුවද, Bunny.net Stream වලට සාපේක්ෂව මාසික වියදම තරමක් ඉහළය.

---

## 5. SENU Learning Academy තුළ එකතු කළ හැකි අමතර ආරක්ෂක ස්ථර (Layered IP Protection)

වීඩියෝ Hosting සේවාවට අමතරව, අපේ LMS පද්ධතිය තුළින්ම පහත ආරක්ෂක ස්ථර ක්‍රියාත්මක කළ හැක:

1. **Dynamic Student Watermark Overlay:**
   - වීඩියෝව Play වන අතරතුර නරඹන සිසුවාගේ **`LMS ID` + සම්පූර්ණ නම** (උදා: `LMS-000002 · Thisaru`) වීඩියෝව මත සියුම්ව (semi-transparent) ස්ථාන මාරු වෙමින් දිස්වේ.
   - යමෙකු ජංගම දුරකථනයකින් තිරය පටිගත කර (Screen Record) පිටතට ලබා දුන්නද, එය කළේ කවුරුන්ද යන්න පැහැදිලිව හඳුනාගත හැක.
2. **Read-Only PDF Viewer (දැනටමත් ක්‍රියාත්මකයි):**
   - පාඨමාලා PDF සටහන් Download කිරීමට හෝ Print කිරීමට නොහැකි ලෙස Canvas Read-Only ක්‍රමයට සකසා ඇත.
3. **Single-Session & Account Suspension (දැනටමත් ක්‍රියාත්මකයි):**
   - සේවයෙන් ඉවත් වන හෝ නීති කඩ කරන සේවකයෙකුගේ ගිණුම **Suspend** කළ සැණින් සියලුම Active Sessions වහාම Logout වී පාඨමාලා ප්‍රවේශය අවහිර වේ.
4. **Access Audit Trail (දැනටමත් ක්‍රියාත්මකයි):**
   - සියලුම පිවිසුම් සහ පරිපාලන ක්‍රියාකාරකම් Audit Log හි සටහන් වේ.

---

## 6. අවංක ආරක්ෂක සීමාවන් (Honest Security Limitations)

කිසිදු වෙබ් පද්ධතියකින් (Udemy, Coursera, Netflix හි පවා) පහත දේ 100% තාක්ෂණිකව නැවැත්විය නොහැක:
- වෙනත් ජංගම දුරකථනයකින් හෝ කැමරාවකින් පරිගණක තිරය වීඩියෝ කිරීම (External Camera Recording).
- පරිගණකයේ Operating System මට්ටමින් සිදු කරන Screen Recording.

**එයට ඇති ලෝක සම්මත විසඳුම:**
1. තාක්ෂණික ආරක්ෂාව: **Bunny Stream (Domain Lock + HLS Encryption + Signed URL)**
2. හඳුනාගැනීමේ ආරක්ෂාව: **Dynamic Student LMS ID Watermark**
3. නීතිමය/ආයතනික ආරක්ෂාව: පුහුණු ද්‍රව්‍ය පිටතට බෙදාහැරීම තහනම් කරන ආයතනික ප්‍රතිපත්තිය (NDA / Staff Policy) සමඟ ගිණුම වහාම Suspend කිරීම.

---

## 7. නිර්දේශිත පියවර සහ තීරණ ලැයිස්තුව (Recommended Next Steps)

| පියවර | විස්තරය | අයිතිකරුගේ තීරණය |
| :---: | :--- | :---: |
| **1** | **වීඩියෝ Hosting සේවාව තෝරාගැනීම:** Bunny.net Stream *(නිර්දේශිත)* ද, නැතහොත් Cloudflare R2 *(10 GB Free)* ද? | `[ ] Bunny Stream` / `[ ] Cloudflare R2` |
| **2** | **Dynamic Student Watermark:** සෑම වීඩියෝවක් මතම සිසුවාගේ `LMS ID + නම` දිස්වන ලෙස සකස් කිරීම | `[ ] අනුමතයි` / `[ ] අවශ්‍ය නැත` |
| **3** | **Domain Lock:** නිල වශයෙන් `academy.senutours.lk` සම්බන්ධ කළ පසු එම Domain එකට පමණක් වීඩියෝ සීමා කිරීම | `[ ] අනුමතයි` |
| **4** | **වැඩ ආරම්භ කිරීම:** තෝරාගත් සේවාවේ ගිණුම ආයතනයේ නමින් සාදා credentials ලබා දුන් පසු LMS Player එක සම්බන්ධ කිරීම | `[ ] සූදානම්` |
