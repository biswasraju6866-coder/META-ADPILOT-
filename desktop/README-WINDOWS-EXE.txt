AdPilot — Windows Desktop EXE Guide (Portable + Setup)
======================================================

এই ফোল্ডারে AdPilot-এর সম্পূর্ণ Desktop packaging সেটআপ দেওয়া আছে। এতে ওয়েব অ্যাপের সব ফিচার (Frontend + Express Backend + সব API + 5–10টি Gemini API Key failover pool + Voice Guide + Custom Audience & Full Publish Blinking Simulators + WhatsApp Conversations Template + Value Rules + Report-to-Next-Campaign + Lead Intelligence Modules 01–12 + 13টি ভাষা) সম্পূর্ণভাবে থাকবে।

কীভাবে ২টি .exe বানাবেন (Windows-এ মাত্র ১ ক্লিক):
1. Windows PC-তে Node.js (v20 বা তার বেশি) ইনস্টল থাকা দরকার।
2. প্রজেক্ট ফোল্ডারের ভেতরে গিয়ে `desktop\build-exe.bat` ফাইলে ডাবল-ক্লিক করুন।
3. কয়েক মিনিট অপেক্ষা করলে `desktop\release\` ফোল্ডারের ভেতরে ২টি ফাইল তৈরি হবে:
   - `AdPilot-Portable-1.0.0.exe`  (ইনস্টল ছাড়াই যেকোনো পিসিতে চলবে)
   - `AdPilot-Setup-1.0.0.exe`     (Desktop শর্টকাট ও Start Menu সহ ফুল সেটআপ ইনস্টলার)

API Key (.env) কোথায় রাখবেন:
- Portable `.exe` এর ঠিক পাশে `.env` ফাইলটি রাখুন, অথবা অ্যাপ খুলে `File -> Open API Key (.env) Folder` ক্লিক করে সেখানে `.env` রাখুন।
- `.env` এর ভেতরে আপনি ৫–১০টি Gemini API Key একসাথে দিতে পারবেন (যেমন `GEMINI_API_KEYS=key1,key2,key3,...` বা `GEMINI_API_KEY`, `GEMINI_API_KEY_2` ... `GEMINI_API_KEY_10`)।

যদি কোনো কারণে স্ক্রিনে এরর আসে:
- এখন আর কালো/ব্ল্যাঙ্ক স্ক্রিন হয়ে আটকে থাকবে না। স্ক্রিনে স্পষ্ট এরর ও Reload / Clear Saved Draft বাটন দেখাবে।
- ডেস্কটপ অ্যাপে `Ctrl+Shift+I` চাপলে পুরো Developer Console দেখা যাবে।
