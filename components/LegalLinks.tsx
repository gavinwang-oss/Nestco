import Link from "next/link";

export default function LegalLinks() {
  return (
    <footer className="text-xs text-gray-500 text-center py-8 px-4">
      <Link href="/tos" className="hover:text-gray-900 underline underline-offset-2">Terms</Link>
      <span className="mx-2">·</span>
      <Link href="/privacy" className="hover:text-gray-900 underline underline-offset-2">Privacy Policy</Link>
      <p className="mt-2">Nestco is not affiliated with or endorsed by any university.</p>
    </footer>
  );
}
