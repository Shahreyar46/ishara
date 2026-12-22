const assert = require("node:assert/strict");
const test = require("node:test");
const { sum } = require("../app/sums");

test("plain sums are answered without an AI", () => {
  for (const [say, answer, typed = ""] of [
    ["450 + 375", "450 + 375 = 825"],
    ["what is 1,275 times 36?", "1,275 × 36 = 45,900"],
    ["15% of 2400", "2,400 × 15% = 360"],
    ["0.1 plus 0.2", "0.1 + 0.2 = 0.3"],
    ["৪৫০ আর ৩৭৫ যোগ করো", "৪৫০ + ৩৭৫ = ৮২৫"],
    ["১২ কে ৫ দিয়ে গুণ করলে কত হয়?", "১২ × ৫ = ৬০"],
    ["৫০০ থেকে ১২০ বাদ দিলে কত হয়?", "৫০০ − ১২০ = ৩৮০"],
    ["২৪০০ এর ১৫% কত", "২,৪০০ × ১৫% = ৩৬০"],
    ["ক্যালকুলেটরে ৪৫০ আর ৩৭৫ যোগ করে বলো কত হয়", "৪৫০ + ৩৭৫ = ৮২৫", "450+375"],
    ["৭৫০ আর ১২৫ গুণ করো", "৭৫০ × ১২৫ = ৯৩,৭৫০"],
  ]) {
    const found = sum(say);
    assert.equal(found?.answer, answer, say);
    assert.equal(found.typed, typed, say);
  }
});
test("anything more than a sum is left to the AI", () => {
  for (const say of [
    "open 2 and 3",
    "write 450 + 375 in the sheet",
    "send 5 and 6 to Rahim",
    "book 2 rooms and 3 beds",
    "10 / 0",
    "১০ আর ১২ তারিখে মিটিং দাও",
    "Calculator",
    "5 and 6",
    "2026-12-17",
  ])
    assert.equal(sum(say), null, say);
});

test("a sum carries English words to say, for a Bangla answer with no voice", () => {
  assert.equal(sum("১০০ গুণ ৫ কত?").spoken, "100 times 5 is 500");
  assert.equal(sum("what is 7 + 3").spoken, "7 plus 3 is 10");
  assert.equal(sum("২০ থেকে ৫ বিয়োগ").spoken, "20 minus 5 is 15");
  assert.equal(sum("10 / 4").spoken, "10 divided by 4 is 2.5");
});
