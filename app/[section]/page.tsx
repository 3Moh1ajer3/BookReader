import Home from "../page";
import { SAMPLE_BOOKS } from "@/data/sampleBooks";

export function generateStaticParams() {
  return [
    ...SAMPLE_BOOKS.map(book => ({ section: book.id })),
    { section: "reader" },
    { section: "library" },
    { section: "book" },
    { section: "admin" },
    { section: "anti-stealer" },
    { section: "courses" },
    { section: "blog" },
    { section: "radar" },
    { section: "services" },
    { section: "portal" },
    { section: "home" },
  ];
}

export default function SectionPage() {
  return <Home />;
}
