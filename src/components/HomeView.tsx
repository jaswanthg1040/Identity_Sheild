import React from 'react';
import {
  ArrowRight,
  BellRing,
  Fingerprint,
  Shield,
  ScanSearch,
  ShieldCheck,
  Eye,
  LockKeyhole,
} from 'lucide-react';

interface HomeViewProps {
  isSignedIn: boolean;
  onProtect: () => void;
  onScan: () => void;
  onViewer: () => void;
  onSignIn: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  isSignedIn,
  onProtect,
  onScan,
  onViewer,
  onSignIn,
}) => {
  return (
    <div className="space-y-16 sm:space-y-20">
      <section className="relative -mx-4 sm:-mx-6">
        <div className="relative grid min-h-[560px] items-center overflow-hidden border-y border-[#eadfd2] bg-[#fbf8f3] px-4 py-12 sm:px-10 lg:min-h-[620px] lg:grid-cols-[1.08fr_.92fr] lg:px-14">
          <div className="relative z-10 max-w-2xl space-y-7">
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#d96832]">
              Edition 01 · Privacy technology
            </p>

            <h1 className="font-display text-[2.8rem] font-extrabold leading-[.98] tracking-[-0.055em] text-slate-950 sm:text-6xl lg:text-[5.2rem]">
              Your photo.
              <br />
              Your <span className="text-[#e85d25]">proof.</span>
            </h1>

            <p className="max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
              Embed invisible ownership, verify copied photos, and keep a clear record of every protected image.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onProtect}
                className="group min-h-[54px] rounded-xl bg-[#e85d25] px-6 text-sm font-bold text-white shadow-[0_14px_30px_-16px_rgba(232,93,37,.8)] transition-all hover:-translate-y-0.5 hover:bg-[#cf4d1b]"
              >
                <span className="inline-flex items-center gap-2">
                  Protect a photo
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </button>
              <button
                type="button"
                onClick={onScan}
                className="min-h-[54px] rounded-xl border border-[#d9cbb9] bg-white px-6 text-sm font-bold text-slate-900 transition-all hover:-translate-y-0.5 hover:border-[#c9b7a1]"
              >
                <span className="inline-flex items-center gap-2">
                  <ScanSearch className="h-4 w-4" />
                  Scan a photo
                </span>
              </button>
            </div>
          </div>

          <div className="relative hidden h-[520px] items-center justify-center lg:flex">
            <div className="absolute h-[420px] w-[420px] rounded-full border border-[#e5d7c7]" />
            <div className="absolute h-[330px] w-[330px] rounded-full border border-[#eadfd2]" />
            <div className="relative z-10 w-[280px] rotate-3 overflow-hidden rounded-[1.5rem] border-[10px] border-white bg-white shadow-[0_30px_70px_-32px_rgba(77,55,35,.45)]">
              <img src="/src/assets/images/sample_coastal_portrait_1797931941842.jpg" alt="Protected photo example" className="h-[350px] w-full object-cover" />
            </div>
            <div className="absolute bottom-16 left-2 z-20 rounded-2xl border border-[#eadfd2] bg-white px-4 py-3 shadow-lg">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#d96832]">Fingerprint</p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-950">FP-8A3F-9C21</p>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-24 space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#d96832]">
            What you can do
          </p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Protection tools, from sharing to proof.
          </h2>
        </div>
        <div className="grid gap-px overflow-hidden rounded-3xl border border-[#eadfd2] bg-[#eadfd2] md:grid-cols-3">
        {[
          {
            icon: LockKeyhole,
            title: 'Hide',
            text: 'Embed invisible ownership information directly inside the image.',
            action: onProtect,
          },
          {
            icon: ScanSearch,
            title: 'Verify',
            text: 'Detect fingerprints and hidden codes in copied or downloaded photos.',
            action: onScan,
          },
          {
            icon: Eye,
            title: 'Respond',
            text: 'Review evidence and prepare clear privacy removal requests.',
            action: onViewer,
          },
        ].map((feature, index) => {
          const Icon = feature.icon;
          return (
            <button
              key={feature.title}
              type="button"
              onClick={feature.action}
              className="group bg-[#fffdfa] p-6 text-left transition-colors hover:bg-white sm:p-8"
            >
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full border border-[#f09a67] bg-[#fff4ed] text-[#e85d25]">
                <Icon className="h-5 w-5" />
              </div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#d96832]">
                0{index}
              </p>
              <h2 className="font-display text-2xl font-extrabold text-slate-950">
                {feature.title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{feature.text}</p>
              <span className="mt-6 inline-flex items-center gap-1 text-xs font-bold text-[#d96832]">
                Explore
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </button>
          );
        })}
        </div>
      </section>

      <section className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-[#eadfd2] bg-[#fffdfa] px-6 py-8 sm:flex-row sm:items-center sm:px-9">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#d96832]">
            Start protecting
          </p>
          <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
            Give every photo a verifiable identity.
          </h2>
        </div>
        <button
          type="button"
          onClick={isSignedIn ? onProtect : onSignIn}
          className="min-h-[48px] shrink-0 rounded-xl bg-[#e85d25] px-5 text-sm font-bold text-white shadow-[0_14px_30px_-16px_rgba(232,93,37,.8)] transition-colors hover:bg-[#cf4d1b]"
        >
          {isSignedIn ? 'Open protection workspace' : 'Sign in to get started'}
        </button>
      </section>

      <section id="how-it-works" className="scroll-mt-24 space-y-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#d96832]">
            How it works
          </p>
          <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-5xl">
            One photo. One identity. Complete control.
          </h2>
        </div>

        <div className="grid border-y border-[#eadfd2] md:grid-cols-3">
          {[
            {
              number: '01',
              title: 'Protect',
              text: 'Upload a photo and add an invisible ownership code, perceptual fingerprint, and sharing details.',
              icon: LockKeyhole,
            },
            {
              number: '02',
              title: 'Share',
              text: 'Send it through a protected viewer with optional screenshot detection and controlled access.',
              icon: ShieldCheck,
            },
            {
              number: '03',
              title: 'Prove',
              text: 'Scan a copy to verify its origin, compare fingerprints, and build evidence for action.',
              icon: Fingerprint,
            },
          ].map((step) => {
            const Icon = step.icon;
            return (
              <article
                key={step.number}
                className="border-b border-[#eadfd2] px-1 py-8 last:border-b-0 md:border-b-0 md:border-r md:px-7 md:py-10 md:first:pl-0 md:last:border-r-0 md:last:pr-0"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#d96832]">{step.number}</span>
                  <Icon className="h-5 w-5 text-slate-400" />
                </div>
                <h3 className="mt-8 font-display text-2xl font-extrabold text-slate-950">{step.title}</h3>
                <p className="mt-3 max-w-sm text-sm leading-7 text-slate-600">{step.text}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="grid items-center gap-10 lg:grid-cols-[.85fr_1.15fr]">
        <div className="rounded-[2rem] border border-[#eadfd2] bg-[#fbf8f3] p-6 sm:p-8">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#d96832]">Photo status</p>
              <p className="mt-2 font-mono text-sm font-bold text-slate-950">FP-8A3F-9C21</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Protected
            </span>
          </div>

          <div className="mt-8 overflow-hidden rounded-2xl border border-white bg-white p-2 shadow-sm">
            <img
              src="/src/assets/images/sample_coastal_portrait_1797931941842.jpg"
              alt="Protected coastal portrait"
              className="h-72 w-full rounded-xl object-cover"
            />
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2">
            {['Invisible code', 'Unique hash', 'Share chain'].map((item) => (
              <div key={item} className="rounded-xl border border-[#eadfd2] bg-white px-2 py-3 text-center text-[10px] font-bold text-slate-600">
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-7">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#d96832]">
            Built for real-world sharing
          </p>
          <h2 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-5xl">
            Invisible protection that remains useful after sharing.
          </h2>
          <p className="max-w-xl text-sm leading-7 text-slate-600 sm:text-base">
            IdentityShield combines steganography, visual fingerprinting, evidence logs, and privacy-focused response tools in one private workspace.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ['Ownership ID', 'A short, human-readable photo identifier'],
              ['Perceptual hash', 'A digital fingerprint for visual matching'],
              ['Evidence trail', 'Timestamped sharing and misuse events'],
              ['Access control', 'Revoke or limit protected photo access'],
            ].map(([title, text]) => (
              <div key={title} className="rounded-2xl border border-[#eadfd2] bg-white p-5">
                <h3 className="font-display text-base font-extrabold text-slate-950">{title}</h3>
                <p className="mt-2 text-xs leading-5 text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="response" className="scroll-mt-24 overflow-hidden rounded-[2rem] bg-slate-950 text-white">
        <div className="grid lg:grid-cols-2">
          <div className="p-7 sm:p-10 lg:p-12">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-orange-400/40 bg-orange-400/10 text-[#ff8a55]">
              <BellRing className="h-5 w-5" />
            </div>
            <p className="mt-8 text-xs font-bold uppercase tracking-[0.22em] text-orange-300">
              Detect and respond
            </p>
            <h2 className="mt-3 max-w-lg font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              When a copy appears, you have evidence ready.
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-7 text-slate-300">
              Compare suspected images, log matches, check platform risk, and prepare a clear takedown or deletion request.
            </p>
          </div>

          <div className="border-t border-white/10 p-7 sm:p-10 lg:border-l lg:border-t-0 lg:p-12">
            <div className="space-y-3">
              {[
                ['Visual scan', 'Match confidence', '92%', 'bg-emerald-400'],
                ['Google Photos', 'Risk review', 'High', 'bg-orange-400'],
                ['Google Drive', 'Risk review', 'Medium', 'bg-yellow-400'],
                ['Gmail', 'Risk review', 'High', 'bg-orange-400'],
              ].map(([label, detail, value, dot]) => (
                <div key={label} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-4">
                  <div>
                    <p className="text-sm font-bold">{label}</p>
                    <p className="mt-1 text-xs text-slate-400">{detail}</p>
                  </div>
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-200">
                    <span className={`h-2 w-2 rounded-full ${dot}`} />
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-24 space-y-7">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#d96832]">
            Clear answers
          </p>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Frequently asked questions
          </h2>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {[
            [
              'Does IdentityShield monitor social or messaging apps?',
              'No. It protects photos you process and share through IdentityShield; it does not monitor WhatsApp, Instagram, or other third-party services.',
            ],
            [
              'Can screenshot detection stop every screenshot?',
              'No. Screenshot deterrence is best-effort and varies by device and browser. It cannot guarantee that a recipient will not capture or redistribute an image.',
            ],
            [
              'Does a fingerprint prove who originally created a photo?',
              'A fingerprint can help compare images and support an evidence trail, but it is not by itself legal proof of authorship or ownership.',
            ],
            [
              'Will IdentityShield send a takedown request for me?',
              'No. It can help prepare a draft for you to review and send. You remain in control of where and whether it is submitted.',
            ],
          ].map(([question, answer]) => (
            <article key={question} className="rounded-2xl border border-[#eadfd2] bg-white p-5 sm:p-6">
              <h3 className="font-display text-base font-extrabold leading-6 text-slate-950">{question}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">{answer}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-[#eadfd2] py-10">
        <div className="grid gap-8 md:grid-cols-[1.25fr_.75fr] md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#d96832]">
              Your private workspace
            </p>
            <h2 className="mt-3 max-w-2xl font-display text-3xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-5xl">
              Take ownership of every photo you share.
            </h2>
          </div>
          <button
            type="button"
            onClick={isSignedIn ? onProtect : onSignIn}
            className="group flex min-h-[58px] items-center justify-between rounded-xl bg-[#e85d25] px-5 text-sm font-bold text-white transition-colors hover:bg-[#cf4d1b]"
          >
            {isSignedIn ? 'Enter workspace' : 'Sign in to workspace'}
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </section>
    </div>
  );
};
