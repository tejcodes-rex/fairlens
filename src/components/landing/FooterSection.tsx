import { Shield } from "lucide-react";
import Link from "next/link";

export default function FooterSection() {
  return (
    <footer className="relative border-t border-white/5 py-16 px-6">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col items-center gap-8 text-center">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600">
              <Shield className="h-4 w-4 text-white" />
            </div>
            <span className="text-lg font-bold gradient-text">FairLens</span>
          </Link>

          {/* Taglines */}
          <div className="space-y-2">
            <p className="text-sm text-slate-400">
              Built for Google Solution Challenge 2026
            </p>
            <p className="text-xs text-slate-600">
              Powered by Google Gemini, Next.js, Firebase
            </p>
          </div>

          {/* Links */}
          <div className="flex gap-8">
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-slate-500 transition-colors hover:text-slate-300"
            >
              GitHub
            </a>
            <a
              href="#"
              className="text-sm text-slate-500 transition-colors hover:text-slate-300"
            >
              About
            </a>
            <a
              href="#"
              className="text-sm text-slate-500 transition-colors hover:text-slate-300"
            >
              Privacy
            </a>
          </div>

          {/* Copyright */}
          <p className="text-xs text-slate-600">
            &copy; {new Date().getFullYear()} FairLens. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
