import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F4FCEB] via-[#E6F6D5] to-[#F1FAE8] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#CFE4BD] rounded-3xl shadow-xl p-6 sm:p-8 text-center space-y-5">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#ECF9C4] border border-[#C5E37A] text-[#0B3C26] text-2xl font-black mx-auto">
          404
        </div>

        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B3C26]">
            404 — Page Not Found
          </h1>
          <p className="text-xs sm:text-sm text-[#54754B] leading-relaxed">
            The URL you entered is invalid or the page does not exist. Please check the address or return to Ulavan Mart.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
          <Link
            href="/"
            className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-[#174B35] hover:bg-[#0B3C26] text-white text-xs font-extrabold transition-colors text-center"
          >
            Go to Home
          </Link>
          <Link
            href="/login"
            className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-white hover:bg-[#F5F7EC] border border-[#D2DFC0] text-[#0B3C26] text-xs font-bold transition-colors text-center"
          >
            Go to Login
          </Link>
        </div>
      </div>
    </div>
  );
}

