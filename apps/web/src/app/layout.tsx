import type { Metadata } from 'next';
import './globals.css';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Ralph Director',
  description: 'Web dashboard for orchestrating Ralph autonomous loops',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body className="min-h-screen bg-ralph-bg text-slate-100 font-sans antialiased">
        <header className="border-b border-ralph-border bg-ralph-surface/80 backdrop-blur sticky top-0 z-10">
          <div className="mx-auto max-w-7xl px-6 h-14 flex items-center gap-6">
            <Link href="/" className="font-semibold tracking-wide">
              <span className="text-ralph-accent">Ralph</span> Director
            </Link>
            <nav className="text-sm text-slate-300 flex gap-4">
              <Link href="/projects" className="hover:text-white">
                Projects
              </Link>
              <Link href="/projects/new" className="hover:text-white">
                Add project
              </Link>
              <Link href="/audit" className="hover:text-white">
                Audit
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-6 py-6">{children}</main>
      </body>
    </html>
  );
}
