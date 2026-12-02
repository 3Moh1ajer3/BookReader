import { FRONT_MATTER_CHAPTER } from "./books/bug-bounty-bootcamp/frontMatter";
import { FOREWORD_CHAPTER } from "./books/bug-bounty-bootcamp/foreword";
import { CHAPTER_1 } from "./books/bug-bounty-bootcamp/chapter1";
import { CHAPTER_2 } from "./books/bug-bounty-bootcamp/chapter2";
import { CHAPTER_3 } from "./books/bug-bounty-bootcamp/chapter3";
import { CHAPTER_4 } from "./books/bug-bounty-bootcamp/chapter4";
import { CHAPTER_5 } from "./books/bug-bounty-bootcamp/chapter5";
import { CHAPTER_6 } from "./books/bug-bounty-bootcamp/chapter6";
import { CHAPTER_7 } from "./books/bug-bounty-bootcamp/chapter7";
import { CHAPTER_8 } from "./books/bug-bounty-bootcamp/chapter8";
import { CHAPTER_9 } from "./books/bug-bounty-bootcamp/chapter9";
import { CHAPTER_10 } from "./books/bug-bounty-bootcamp/chapter10";
import { CHAPTER_11 } from "./books/bug-bounty-bootcamp/chapter11";
import { CHAPTER_12 } from "./books/bug-bounty-bootcamp/chapter12";
import { CHAPTER_13 } from "./books/bug-bounty-bootcamp/chapter13";
import { CHAPTER_14 } from "./books/bug-bounty-bootcamp/chapter14";
import { CHAPTER_15 } from "./books/bug-bounty-bootcamp/chapter15";
import { CHAPTER_16 } from "./books/bug-bounty-bootcamp/chapter16";
import { CHAPTER_17 } from "./books/bug-bounty-bootcamp/chapter17";
import { CHAPTER_18 } from "./books/bug-bounty-bootcamp/chapter18";
import { CHAPTER_19 } from "./books/bug-bounty-bootcamp/chapter19";
import { CHAPTER_20 } from "./books/bug-bounty-bootcamp/chapter20";
import { CHAPTER_21 } from "./books/bug-bounty-bootcamp/chapter21";
import { CHAPTER_22 } from "./books/bug-bounty-bootcamp/chapter22";
import { CHAPTER_23 } from "./books/bug-bounty-bootcamp/chapter23";
import { CHAPTER_24 } from "./books/bug-bounty-bootcamp/chapter24";
import { CHAPTER_25 } from "./books/bug-bounty-bootcamp/chapter25";
import { INDEX_CHAPTER } from "./books/bug-bounty-bootcamp/index";
import { Book } from "@/types/reader";

export const BUG_BOUNTY_BOOTCAMP_BOOK: Book = {
  id: "bug-bounty-bootcamp",
  title: "Bug Bounty Bootcamp",
  author: "Vickie Li",
  description: "The guide to finding and reporting web vulnerabilities.",
  language: "en",
  workId: "bug-bounty-bootcamp",
  editionLabel: "English",
  podcastBookId: "bug-bounty-bootcamp",
  searchIndexUrl: "/books/bug-bounty-bootcamp/search.json",
  source: {"format":"pdf","fileName":"book2.pdf","sha256":"3aba7a3c85d94da77f4515b924c4092c79250d820232e2817f998c49c501f202","mode":"text"},
  coverGradient: "from-sky-950 via-blue-950 to-slate-900",
  chapters: [
    FRONT_MATTER_CHAPTER,
    FOREWORD_CHAPTER,
    CHAPTER_1,
    CHAPTER_2,
    CHAPTER_3,
    CHAPTER_4,
    CHAPTER_5,
    CHAPTER_6,
    CHAPTER_7,
    CHAPTER_8,
    CHAPTER_9,
    CHAPTER_10,
    CHAPTER_11,
    CHAPTER_12,
    CHAPTER_13,
    CHAPTER_14,
    CHAPTER_15,
    CHAPTER_16,
    CHAPTER_17,
    CHAPTER_18,
    CHAPTER_19,
    CHAPTER_20,
    CHAPTER_21,
    CHAPTER_22,
    CHAPTER_23,
    CHAPTER_24,
    CHAPTER_25,
    INDEX_CHAPTER,
  ],
};
