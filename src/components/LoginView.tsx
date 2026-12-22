import React from 'react';
import { ArrowLeft, CheckCircle2, LockKeyhole, ShieldCheck } from 'lucide-react';

interface LoginViewProps {
  error: string | null;
  onSignIn: () => void;
  onBack: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  error,
  onSignIn,
  onBack,
}) => {
  return (
    <div className="mx-auto max-w-5xl py-3 sm:py-8">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2 text-sm font-semibold text-slate-600 transition-colors hover:text-slate-950"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to home
      </button>

      <div className="grid overflow-hidden rounded-[2rem] border border-[#eadfd2] bg-white shadow-[0_24px_70px_-38px_rgba(66,47,28,.28)] md:grid-cols-[1fr_.88fr]">
        <section className="relative overflow-hidden border-b border-[#eadfd2] bg-[#fbf8f3] p-6 sm:p-10 md:border-b-0 md:border-r">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border border-[#eadfd2]" />
          <div className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full border border-[#eadfd2]" />
          <div className="relative mb-10 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#f09a67] bg-[#fff4ed] text-[#e85d25]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <p className="relative text-xs font-bold uppercase tracking-[0.22em] text-[#d96832]">
            Your private photo workspace
          </p>
          <h1 className="relative mt-3 max-w-md font-display text-3xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-[2.65rem]">
            Your photos. Your records. All in one place.
          </h1>
          <p className="relative mt-4 max-w-md text-sm leading-7 text-slate-600">
            Sign in to access your protection tools, ownership scans, evidence, and privacy response drafts.
          </p>

          <div className="relative mt-8 space-y-3">
            {[
              'Protect and fingerprint images',
              'Review ownership scan results',
              'View misuse evidence securely',
            ].map((item) => (
              <div key={item} className="flex items-center gap-3 text-sm font-semibold text-slate-700">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#e85d25]" />
                {item}
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col justify-center bg-white p-6 sm:p-10">
          <div className="mb-7">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#eadfd2] bg-[#fff8f2] text-[#d96832]">
              <LockKeyhole className="h-5 w-5" />
            </div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#d96832]">Secure sign in</p>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-950">Access your account</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Use your Google account to open your private workspace.</p>
          </div>

          {error && (
            <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={onSignIn}
            className="flex min-h-[54px] w-full items-center justify-center gap-3 rounded-xl border border-[#d9cbb9] bg-white px-5 text-sm font-bold text-slate-900 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#d96832] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#e85d25]/20"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5">
              <path fill="#4285F4" d="M21.35 12.2c0-.71-.06-1.24-.19-1.78H12v3.24h5.37a4.6 4.6 0 0 1-1.99 3.02v2.44h3.23c1.89-1.74 2.74-4.31 2.74-6.92Z"/>
              <path fill="#34A853" d="M12 21.75c2.69 0 4.95-.88 6.61-2.63l-3.23-2.44c-.89.6-2.03.96-3.38.96-2.6 0-4.8-1.75-5.59-4.1H3.07v2.52A9.75 9.75 0 0 0 12 21.75Z"/>
              <path fill="#FBBC05" d="M6.41 13.54A5.86 5.86 0 0 1 6.1 12c0-.53.09-1.05.31-1.54V7.94H3.07A9.75 9.75 0 0 0 2.25 12c0 1.46.31 2.84.82 4.06l3.34-2.52Z"/>
              <path fill="#EA4335" d="M12 6.36c1.46 0 2.77.5 3.8 1.48l2.86-2.86A9.48 9.48 0 0 0 12 2.25a9.75 9.75 0 0 0-8.93 5.69l3.34 2.52C7.2 8.11 9.4 6.36 12 6.36Z"/>
            </svg>
            Continue securely with Google
          </button>

          <p className="mt-5 text-center text-xs leading-5 text-slate-500">
            Sign-in associates your protected photos and activity with your account. We never submit takedown requests without your action.
          </p>
        </section>
      </div>
    </div>
  );
};
