# -*- coding: utf-8 -*-
# ข้อสอบ 40 ข้อ: correct option is ALWAYS written first (o[0]); build step moves it to a target position.
import json, random, subprocess, os, sys, tempfile

Q = []
def q(id, s, lv, tp, text, o, why, code="", inp="", mono=False, t=None, exp=None, mode="run"):
    Q.append(dict(id=id, s=s, lv=lv, tp=tp, q=text, code=code, inp=inp, o=o, w=why, mono=mono,
                  t=t or {"E":25,"M":40,"H":60}[lv] + (10 if code else 0), exp=exp, mode=mode))

# ---------------- ด่าน 1 : BOOT UP ----------------
q(1,1,"E","base","ไฟล์ hello.cpp ต้องผ่านขั้นตอนใดก่อน จึงจะรันเป็นโปรแกรมได้?",
  ["ถูกแปลเป็นภาษาเครื่อง (0 กับ 1) โดยคอมไพเลอร์","ถูกอ่านทีละบรรทัดโดยเบราว์เซอร์","ถูกบีบอัดเป็นไฟล์ .zip","ไม่ต้องผ่านอะไร เปิดรันได้เลย"],
  "C++ แปลทั้งไฟล์เป็นภาษาเครื่อง (hello.exe) ก่อนรัน และตรวจไวยากรณ์ไปด้วย ถ้ามี error จะยังไม่ได้ไฟล์ที่รันได้", mode="none")
q(2,1,"E","base","โปรแกรม C++ เริ่มทำงานที่ฟังก์ชันใด?",
  ["main","start","cout","include"],
  "`int main() { }` คือจุดเริ่มต้น โปรแกรมเริ่มทำงานจากบรรทัดแรกในปีกกาของ main", mode="none", mono=True)
q(3,1,"E","base","โค้ดนี้แสดงผลอะไรบนหน้าจอ?",
  ["7\n3 + 4","3 + 4\n7","7\n7","3 + 4\n3 + 4"],
  "`3 + 4` ที่ไม่มีเครื่องหมายคำพูดคือการคำนวณ ได้ 7 แต่ `\"3 + 4\"` ในเครื่องหมายคำพูดคือข้อความ พิมพ์ตามตัวอักษร",
  code='cout << 3 + 4 << endl;\ncout << "3 + 4" << endl;', mono=True, exp="7\n3 + 4")
q(4,1,"E","base","โค้ดนี้แสดงผลอะไร?",
  ["B","A\nB","B\nC","A\nB\nC"],
  "ข้อความหลัง `//` และข้อความระหว่าง `/* */` เป็น comment คอมพิวเตอร์ข้าม เหลือเฉพาะคำสั่งที่ไม่ถูกครอบ",
  code='// cout << "A" << endl;\ncout << "B" << endl;\n/* cout << "C" << endl; */', mono=True, exp="B")
q(5,1,"E","var","โค้ดนี้แสดงผลอะไร?",
  ["6","5","51","เกิด error เพราะ a ไม่เท่ากับ a + 1"],
  "`=` ไม่ใช่ 'เท่ากับ' แต่คือคำสั่ง 'เขียนค่าทางขวาลงช่องทางซ้าย' อ่าน a (5) บวก 1 แล้วเขียนกลับลง a จึงได้ 6",
  code='int a = 5;\na = a + 1;\ncout << a;', exp="6")
q(6,1,"E","var","ข้อมูลแบบใดควรเก็บด้วยตัวแปรชนิด double?",
  ["ค่าเฉลี่ยคะแนน เช่น 82.33","ตัวอักษรเดี่ยว เช่น 'A'","ค่าจริงหรือเท็จ เช่น true","ข้อความ เช่น \"Bank\""],
  "double เก็บเลขทศนิยม (แม่นยำราว 15 หลัก) ส่วน char เก็บอักขระ 1 ตัว, bool เก็บจริง/เท็จ, string เก็บข้อความ", mode="none")
q(7,1,"M","base","ผู้ใช้พิมพ์ 3 กด Enter แล้วพิมพ์ 4 กด Enter โปรแกรมนี้แสดงอะไร?",
  ["7","34","3","error เพราะต้องพิมพ์ 2 ค่าในบรรทัดเดียว"],
  "cin ข้ามช่องว่างและการขึ้นบรรทัดให้เอง จึงอ่าน a = 3 และ b = 4 ได้ แล้ว a + b = 7 (บวกเลข ไม่ใช่ต่อข้อความ)",
  code='int a, b;\ncin >> a >> b;\ncout << a + b;', inp="3\n4\n", exp="7")
q(8,1,"M","var","โค้ดนี้เกิดอะไรขึ้น?",
  ["คอมไพล์ไม่ผ่าน เพราะ const เปลี่ยนค่าไม่ได้","พิมพ์ 120","พิมพ์ 100","พิมพ์ 220"],
  "const ล็อกค่าไว้ ห้ามเขียนทับ คอมไพเลอร์จะแจ้ง error ตั้งแต่ก่อนรันโปรแกรม จึงใช้กับค่าที่ไม่ควรเปลี่ยน เช่น คะแนนเต็ม",
  code='const int maxScore = 100;\nmaxScore = 120;\ncout << maxScore;', mode="cerr")
q(9,1,"M","var","กำหนด int x = 50000; และ long long y = 50000; ข้อใดถูกต้อง?",
  ["y * y ได้ 2500000000 ถูกต้อง แต่ x * x เกินช่วงของ int ผลลัพธ์ไม่แน่นอน","x * x และ y * y ได้ 2500000000 เหมือนกันทั้งคู่","x * x ได้ 2500000000 แต่ y * y เกินช่วง","ทั้ง x * x และ y * y เกินช่วง ผลไม่แน่นอนทั้งคู่"],
  "int เก็บได้ราว ±2,147,483,647 แต่ 50000 × 50000 = 2,500,000,000 เกินช่วง จึงล้น (ผลไม่รับประกัน) ส่วน long long เก็บได้ถึงราว 9.2 × 10¹⁸ ดูขอบเขตในโจทย์ก่อนเลือกชนิดเสมอ", mode="none")
q(10,1,"M","base","ผู้ใช้พิมพ์ Nina Wong (เว้นวรรคกลาง) แล้วกด Enter โปรแกรมแสดงอะไร?",
  ["Hi Nina","Hi Nina Wong","Hi Wong","Hi "],
  "cin >> อ่านถึงช่องว่างแล้วหยุด จึงได้แค่ Nina ถ้าอยากอ่านทั้งบรรทัดต้องใช้ getline(cin, name)",
  code='string name;\ncin >> name;\ncout << "Hi " << name;', inp="Nina Wong\n", exp="Hi Nina", mono=True)

# ---------------- ด่าน 2 : COMPUTE ----------------
q(11,2,"E","op","โค้ดนี้แสดงผลอะไร?",
  ["3 2","3.4 2","3 3","2 3"],
  "int หาร int ได้ผลหารเป็นจำนวนเต็ม (ตัดเศษทิ้ง) 17 / 5 = 3 ส่วน % ให้เศษ 17 % 5 = 2 (17 = 5 × 3 + 2)",
  code='cout << 17 / 5 << " " << 17 % 5;', mono=True, exp="3 2")
q(12,2,"E","op","โค้ดนี้แสดงผลอะไร?",
  ["14","20","24","9"],
  "คูณทำก่อนบวก: 3 * 4 = 12 แล้ว 2 + 12 = 14 ลำดับการคำนวณ: ( ) → * / % → + −",
  code='cout << 2 + 3 * 4;', mono=True, exp="14")
q(13,2,"E","op","โค้ดนี้แสดงผลอะไร?",
  ["3.5","3","4","2"],
  "มีทศนิยมอย่างน้อยหนึ่งฝั่ง ผลหารจึงเป็นทศนิยม 7.0 / 2 = 3.5 (ถ้าเป็น 7 / 2 จะได้ 3)",
  code='cout << 7.0 / 2;', mono=True, exp="3.5")
q(14,2,"E","op","ข้อใดเขียน √(x² + y²) เป็น C++ ได้ถูกต้อง (include <cmath> แล้ว)?",
  ["sqrt(x*x + y*y)","sqrt(x² + y²)","√(x^2 + y^2)","sqrt(x y + x y)"],
  "ต้องเขียน * ทุกครั้งที่คูณ (x² เขียนเป็น x*x) และใช้ sqrt() จาก <cmath> ส่วน ^ ใน C++ ไม่ใช่ยกกำลัง แต่เป็น XOR ระดับบิต", mode="none", mono=True)
q(15,2,"M","op","โค้ดนี้แสดงผลอะไร?",
  ["6 5","5 6","6 6","5 5"],
  "x++ ส่งค่าเดิม (5) ให้ y ก่อน แล้วค่อยเพิ่ม x เป็น 6 จึงได้ x = 6 และ y = 5",
  code='int x = 5;\nint y = x++;\ncout << x << " " << y;', mono=True, exp="6 5")
q(16,2,"M","op","โค้ดนี้แสดงผลอะไร?",
  ["16","11","13","8"],
  "x += 3 คือ x = x + 3 → 8 จากนั้น x *= 2 คือ x = x * 2 → 16 ทำทีละบรรทัดตามลำดับ ไม่ใช่ 5 + 3 * 2",
  code='int x = 5;\nx += 3;\nx *= 2;\ncout << x;', mono=True, exp="16")
q(17,2,"M","op","โค้ดนี้แสดงผลอะไร?",
  ["82","82.33","82.3333","83"],
  "ผลรวม 247 เป็น int หารด้วย 3 (int) จึงตัดเศษทิ้งได้ 82 ถ้าอยากได้ทศนิยมให้หารด้วย 3.0 หรือแปลงชนิดเป็น double ก่อน",
  code='int a = 80, b = 75, c = 92;\ncout << (a + b + c) / 3;', mono=True, exp="82")
q(18,2,"M","cond","โค้ดนี้แสดงผลอะไร?",
  ["0 1","1 0","1 1","0 0"],
  "&& ต้องจริงทั้งคู่: 10 > 3 จริง แต่ 2 > 5 เท็จ → 0 ส่วน || จริงอย่างน้อยหนึ่งฝั่ง: 7 % 2 == 1 จริง → 1 (จริงแสดงเป็น 1 เท็จเป็น 0)",
  code='cout << (10 > 3 && 2 > 5) << " ";\ncout << (7 % 2 == 1 || 8 < 2);', mono=True, exp="0 1")
q(19,2,"M","var","โค้ดนี้แสดงผลอะไร?",
  ["C","A2","67","B"],
  "ตัวอักษรเก็บเป็นรหัส ASCII: 'A' คือ 65 บวก 2 ได้ 67 ซึ่งเป็นรหัสของ 'C' เมื่อเก็บกลับในตัวแปร char จึงพิมพ์เป็นตัวอักษร C",
  code="char c = 'A';\nc = c + 2;\ncout << c;", mono=True, exp="C")
q(20,2,"H","var","โค้ดนี้แสดงผลอะไร?",
  ["98 b","b b","98 98","b 98"],
  "'a' + 1 เป็นการบวกจำนวนเต็ม (รหัสของ 'a' คือ 97) ได้ 98 ส่วน (char) แปลงผลบวกกลับเป็นตัวอักษร จึงได้ b",
  code="cout << 'a' + 1 << \" \"\n     << (char)('a' + 1);", mono=True, exp="98 b")

# ---------------- ด่าน 3 : DECIDE ----------------
q(21,3,"E","cond","โค้ดนี้มีบั๊กอะไร (ต้องการตรวจว่า score เท่ากับ 100)?",
  ["ใช้ = (เขียนค่า) แทน == (เปรียบเทียบ)","ลืม ; ท้ายบรรทัด if","ต้องเปลี่ยน cin เป็น cout","ไม่มีบั๊ก"],
  "`if (score = 100)` เขียนค่า 100 ลง score แล้วเงื่อนไขเป็นจริงเสมอ ต้องเขียน `==` เพื่อเปรียบเทียบ",
  code='int score;\ncin >> score;\nif (score = 100)\n    cout << "Perfect!";', inp="50\n", mode="compile")
q(22,3,"E","loop","โค้ดนี้เกิดอะไรขึ้น?",
  ["พิมพ์ 1 ซ้ำไม่หยุด (ลูปไม่รู้จบ)","พิมพ์ 1 2 3 4 5","พิมพ์ 1 รอบเดียวแล้วจบ","คอมไพล์ไม่ผ่าน"],
  "ลืมปรับค่า i (i++) ในลูป เงื่อนไข i <= 5 จึงเป็นจริงตลอด วนไม่รู้จบ กด Ctrl + C เพื่อหยุด",
  code='int i = 1;\nwhile (i <= 5) {\n    cout << i << " ";\n}', mode="compile")
q(23,3,"E","cond","โค้ดนี้แสดงผลอะไร?",
  ["Tue","Mon","?","TueMon"],
  "switch เทียบ day กับแต่ละ case: ตรง case 2 จึงพิมพ์ Tue แล้ว break ออกจาก switch",
  code='int day = 2;\nswitch (day) {\n    case 1: cout << "Mon"; break;\n    case 2: cout << "Tue"; break;\n    default: cout << "?";\n}', mono=True, exp="Tue")
q(24,3,"M","cond","โค้ดนี้แสดงผลอะไร?",
  ["B+","B","B+B","A"],
  "else if ไล่จากบนลงล่าง เจอเงื่อนไขแรกที่เป็นจริง (78 >= 75) ก็ทำแล้วข้ามที่เหลือทั้งหมด จึงไม่พิมพ์ B",
  code='int s = 78;\nif (s >= 80)      cout << "A";\nelse if (s >= 75) cout << "B+";\nelse if (s >= 70) cout << "B";\nelse              cout << "C";', mono=True, exp="B+")
q(25,3,"M","cond","โค้ดนี้แสดงผลอะไร?",
  ["Tue Wed","Tue","Tue Wed ?","Wed"],
  "case 2 ไม่มี break จึงไหลต่อไปทำ case 3 (Wed) จนเจอ break นี่คือเหตุผลที่ต้องใส่ break ทุก case",
  code='int day = 2;\nswitch (day) {\n    case 1: cout << "Mon "; break;\n    case 2: cout << "Tue ";\n    case 3: cout << "Wed "; break;\n    default: cout << "?";\n}', mono=True, exp="Tue Wed")
q(26,3,"M","cond","โค้ดนี้แสดงผลอะไร?",
  ["B","AB","A","ไม่พิมพ์อะไรเลย"],
  "if ที่ไม่มี { } คุมแค่คำสั่งเดียวที่ตามมา (cout << \"A\") ส่วน cout << \"B\" อยู่นอก if จึงทำงานเสมอ ควรใส่ { } ทุกครั้ง",
  code='int x = 5;\nif (x > 10)\n    cout << "A";\n    cout << "B";', exp="B")
q(27,3,"M","ctrl","โค้ดนี้แสดงผลอะไร?",
  ["1 2 4","1 2 4 5","1 2","1 2 3 4"],
  "i = 3: continue ข้ามรอบนี้ ไม่พิมพ์ ส่วน i = 5: break ออกจากลูปก่อนพิมพ์ จึงพิมพ์เฉพาะ 1 2 4",
  code='for (int i = 1; i <= 5; i++) {\n    if (i == 3) continue;\n    if (i == 5) break;\n    cout << i << " ";\n}', mono=True, exp="1 2 4")
q(28,3,"M","loop","โค้ดนี้แสดงผลอะไร?",
  ["X","ไม่พิมพ์อะไรเลย","X วนไม่หยุด","คอมไพล์ไม่ผ่าน"],
  "do-while ทำก่อนแล้วค่อยตรวจเงื่อนไขท้ายลูป จึงทำอย่างน้อย 1 รอบเสมอ ส่วน while จะตรวจก่อนและอาจไม่ทำเลย",
  code='int n = 0;\ndo {\n    cout << "X";\n    n++;\n} while (n < 0);', exp="X")
q(29,3,"H","loop","โค้ดนี้แสดงผลอะไร?",
  ["1","3","0","2"],
  "`;` ท้าย for ทำให้ลูปวนคำสั่งว่างเปล่า 3 รอบ แล้วบล็อก { c++; } ถูกทำครั้งเดียวหลังลูปจบ จึงได้ 1 ห้ามใส่ ; ท้าย for ( )",
  code='int c = 0;\nfor (int i = 0; i < 3; i++);\n{\n    c++;\n}\ncout << c;', mono=True, exp="1")
q(30,3,"H","trace","โค้ดนี้แสดงผลอะไร?",
  ["81 4","27 3","81 3","50 4"],
  "ไล่ทีละรอบ: x = 3 (cnt 1), 9 (2), 27 (3), 81 (4) พอ x = 81 เงื่อนไข x < 50 เป็นเท็จ จึงออกลูปพร้อมพิมพ์ 81 4 ต้องไล่ค่าตามลำดับ ห้ามคิดข้ามรอบ",
  code='int x = 1, cnt = 0;\nwhile (x < 50) {\n    x *= 3;\n    cnt++;\n}\ncout << x << " " << cnt;', mono=True, exp="81 4")

# ---------------- ด่าน 4 : DEEP LOOP ----------------
q(31,4,"E","arr","int a[5]; ช่องแรกและช่องสุดท้ายที่ใช้ได้คือข้อใด?",
  ["a[0] และ a[4]","a[1] และ a[5]","a[0] และ a[5]","a[1] และ a[4]"],
  "index เริ่มที่ 0 ช่องสุดท้ายคือ n − 1 = 4 การเข้า a[5] คือเกินขอบ ผลลัพธ์ไม่แน่นอน", mode="none", mono=True)
q(32,4,"E","trace","ต้องการหยิบหลักหน่วยของ n (เช่น 2569 → 9) ใช้นิพจน์ใด?",
  ["n % 10","n / 10","n % 2","n * 10"],
  "% 10 ได้เศษจากการหารด้วย 10 คือหลักหน่วย ส่วน / 10 ตัดหลักหน่วยทิ้ง (2569 / 10 = 256) สองตัวนี้ใช้สลับกันเพื่อแยกหลัก", mode="none", mono=True)
q(33,4,"E","nest","โค้ดนี้พิมพ์ * ทั้งหมดกี่ตัว?",
  ["12","7","3","4"],
  "ลูปในวนครบ 4 รอบ ต่อลูปนอก 1 รอบ ลูปนอกมี 3 รอบ รวม 3 × 4 = 12 ครั้ง",
  code='for (int i = 1; i <= 3; i++)\n    for (int j = 1; j <= 4; j++)\n        cout << "*";', exp="************", mode="count")
q(34,4,"M","trace","โค้ดนี้แสดงผลอะไร?",
  ["55 3","55 10","45 3","10 3"],
  "sum เก็บผลรวม 1 ถึง 10 = 55 (ตัวสะสม) ส่วน cnt นับเลขที่หาร 3 ลงตัว คือ 3, 6, 9 จึงได้ 3 (ตัวนับ) ทั้งคู่ประกาศนอกลูป ค่าจึงไม่ถูกล้าง",
  code='int n = 10, sum = 0, cnt = 0;\nfor (int i = 1; i <= n; i++) {\n    sum += i;\n    if (i % 3 == 0) cnt++;\n}\ncout << sum << " " << cnt;', mono=True, exp="55 3")
q(35,4,"M","nest","โค้ดนี้แสดงผลอะไร?",
  ["1\n12\n123","123\n123\n123","1\n22\n333","123\n12\n1"],
  "ลูปในวิ่ง j = 1 ถึง i แถวที่ 1 มี 1 ตัว แถวที่ 2 มี 2 ตัว ... และพิมพ์ j (ไม่ใช่ i) จึงได้ 1, 12, 123 (ถ้าพิมพ์ i จะได้ 1, 22, 333)",
  code='for (int i = 1; i <= 3; i++) {\n    for (int j = 1; j <= i; j++)\n        cout << j;\n    cout << endl;\n}', mono=True, exp="1\n12\n123")
q(36,4,"M","arr","โค้ดนี้แสดงผลอะไร?",
  ["27 9","27 4","9 27","22 9"],
  "วนอ่าน array รอบเดียวได้ทั้งผลรวมและค่ามากสุด: 4 + 9 + 2 + 7 + 5 = 27 ส่วน mx เริ่มที่ h[0] แล้วอัปเดตเมื่อเจอค่ามากกว่า จึงได้ 9",
  code='int h[5] = {4, 9, 2, 7, 5};\nint sum = 0, mx = h[0];\nfor (int i = 0; i < 5; i++) {\n    sum += h[i];\n    if (h[i] > mx) mx = h[i];\n}\ncout << sum << " " << mx;', mono=True, exp="27 9")
q(37,4,"M","trace","โค้ดนี้แสดงผลอะไร?",
  ["4021","0421","421","1204"],
  "ไล่ทีละรอบ: r = 4 (n = 120) → r = 40 (n = 12) → r = 402 (n = 1) → r = 4021 (n = 0 ออกลูป) ทุกรอบหยิบหลักขวาของ n มาต่อท้าย r",
  code='int n = 1204, r = 0;\nwhile (n > 0) {\n    r = r * 10 + n % 10;\n    n /= 10;\n}\ncout << r;', mono=True, exp="4021")
q(38,4,"H","ctrl","ตรวจจำนวนเฉพาะ โดยตั้งเงื่อนไขลูปเป็น i * i < n (ไม่มี =) ถ้า n = 49 โปรแกรมจะได้ผลอย่างไร?",
  ["PRIME (ผิด เพราะไม่ได้ตรวจ i = 7)","NOT PRIME (ถูกต้อง)","วนไม่รู้จบ","คอมไพล์ไม่ผ่าน"],
  "49 = 7 × 7 ต้องตรวจถึง i = 7 พอดี แต่ i * i < n หยุดที่ i = 6 (7 × 7 ไม่น้อยกว่า 49) จึงพลาด ต้องใช้ i * i <= n เพราะตัวหารที่ต้องตรวจรวมค่า √n ด้วย",
  code='long long n = 49;\nbool prime = (n >= 2);\nfor (long long i = 2; i * i < n; i++) {\n    if (n % i == 0) {\n        prime = false;\n        break;\n    }\n}\ncout << (prime ? "PRIME" : "NOT PRIME");', exp="PRIME", mode="run")
q(39,4,"H","arr","โค้ดนี้แสดงผลอะไร?",
  ["3 2 0","2 3 0","3 2 1","1 3 0"],
  "ใช้ค่าที่อ่านได้เป็นเลขช่อง: เจอ 5 สามครั้ง → cnt[5] = 3, เจอ 2 สองครั้ง → cnt[2] = 2, ไม่เคยเจอ 4 → cnt[4] = 0",
  code='int cnt[6] = {0};\nint d[7] = {2, 5, 2, 3, 5, 5, 0};\nfor (int i = 0; i < 7; i++)\n    cnt[d[i]]++;\ncout << cnt[5] << " " << cnt[2] << " " << cnt[4];', mono=True, exp="3 2 0")
q(40,4,"H","nest","โค้ดนี้แสดงผลอะไร?",
  ["3","4","5","2"],
  "break ออกเฉพาะลูปที่ครอบมัน (ลูป j) ไม่ใช่ลูป i: i = 1 ชน i == j ที่ j = 1 → break (c = 0) / i = 2 นับที่ j = 1 และ j = 3 (c = 2) / i = 3 นับที่ j = 1 แล้ว break ที่ j = 3 (c = 3)",
  code='int c = 0;\nfor (int i = 1; i <= 3; i++) {\n    for (int j = 1; j <= 3; j++) {\n        if (j == 2) continue;\n        if (i == j) break;\n        c++;\n    }\n}\ncout << c;', mono=True, exp="3")

# ---------------- verify ----------------
def norm(s):
    return "\n".join(" ".join(l.split()) for l in s.strip().splitlines())

def verify():
    ok = True
    wd = tempfile.mkdtemp(prefix="vq_")
    for it in Q:
        if not it["code"] or it["mode"] == "none":
            continue
        src = "#include <iostream>\n#include <cmath>\n#include <string>\n#include <iomanip>\nusing namespace std;\nint main() {\n" + it["code"] + "\n    return 0;\n}\n"
        p = os.path.join(wd, "q%d.cpp" % it["id"]); open(p, "w", encoding="utf-8").write(src)
        exe = os.path.join(wd, "q%d" % it["id"])
        r = subprocess.run(["g++", "-std=c++17", "-O0", p, "-o", exe], capture_output=True, text=True)
        if it["mode"] == "cerr":
            if r.returncode == 0: print("FAIL q%d: expected compile error" % it["id"]); ok = False
            else: print("ok q%d (compile error as expected)" % it["id"])
            continue
        if r.returncode != 0:
            print("FAIL q%d: compile error\n%s" % (it["id"], r.stderr[:500])); ok = False; continue
        if it["mode"] == "compile":
            print("ok q%d (compiles)" % it["id"]); continue
        out = subprocess.run([exe], input=it["inp"], capture_output=True, text=True, timeout=5).stdout
        good = norm(out) == norm(it["exp"])
        opt_ok = norm(it["o"][0]).startswith(norm(it["exp"])) if it["mode"] == "run" else True
        if it["mode"] == "count":
            good = (len(out.strip()) == 12) and it["o"][0] == "12"
            opt_ok = True
        print(("ok " if good and opt_ok else "FAIL ") + "q%d  got=%r  exp=%r  correctopt=%r" % (it["id"], out, it["exp"], it["o"][0]))
        if not (good and opt_ok): ok = False
    return ok

def structure_checks():
    from collections import Counter
    c = Counter(i["lv"] for i in Q); print("levels", dict(c))
    per = {}
    for i in Q: per.setdefault(i["s"], Counter())[i["lv"]] += 1
    print({k: dict(v) for k, v in per.items()})
    for i in Q:
        assert len(i["o"]) == 4 and len(set(i["o"])) == 4, i["id"]
    assert len(Q) == 40 and [i["id"] for i in Q] == list(range(1, 41))
    # distinct wrong options also must not equal correct option once normalised
    for i in Q:
        assert len({norm(x) for x in i["o"]}) == 4, ("dup norm", i["id"])

def export(path):
    # place correct answer at a balanced, shuffled target position
    rnd = random.Random(2569)
    targets = [0,1,2,3] * 10; rnd.shuffle(targets)
    out = []
    for it, tpos in zip(Q, targets):
        correct, wrong = it["o"][0], it["o"][1:]
        opts = wrong[:tpos] + [correct] + wrong[tpos:]
        d = {k: it[k] for k in ("id","s","lv","tp","q","code","inp","mono","t","w")}
        d["o"] = opts; d["a"] = tpos
        out.append(d)
    json.dump(out, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    from collections import Counter
    print("answer positions", Counter(d["a"] for d in out))

if __name__ == "__main__":
    structure_checks()
    good = verify()
    if not good: sys.exit(1)
    export("bank.json")
    print("ALL VERIFIED")
