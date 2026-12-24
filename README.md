# recite

A private test page for checking Quran recitation from memory. A tester picks a passage, recites it, and sees
which words sounded wrong, missing or added. Two open models listen to each recording:
[Tilawa](https://github.com/yazinsai/tilawa) (MIT) and
[Quran Muaalem](https://pypi.org/project/quran-muaalem/) (QML 1.0). It checks words, letters and tashkil, not
tajweed. Results come from AI and can be wrong; this is a practice aid, not a replacement for a teacher.

`web/` is the page and its small server. `engine/` runs the models on a separate machine. Quran text is from
[Tanzil](https://tanzil.net). The Arabic typeface is Amiri Quran (SIL Open Font License).
