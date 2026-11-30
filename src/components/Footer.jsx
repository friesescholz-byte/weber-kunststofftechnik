import React from 'react';
import { ArrowUp, Lock, ExternalLink, ArrowRight } from 'lucide-react';
import { COMPANY_FACTS, IMAGES } from '../data/weberData';

export default function Footer({ onNavigate, onOpenRequestModal }) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNav = (e, path) => {
    e.preventDefault();
    if (onNavigate) onNavigate(path);
  };

  const handleSectionScroll = (e, sectionId) => {
    e.preventDefault();
    if (window.location.pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    if (onNavigate) {
      onNavigate(`/#${sectionId}`);
    }
  };

  return (
    <footer className="bg-[#081b0d] text-neutral-300 text-xs pt-16 pb-12 border-t border-[#1c5f2e]/40">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        
        {/* Main Footer Info Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10 items-start">
          
          {/* Col 1: Branding, Die 3 Kernbereiche & Description */}
          <div className="md:col-span-4 space-y-4">
            <a 
              href="/" 
              onClick={(e) => handleNav(e, '/')}
              className="inline-flex items-center group"
            >
              <img 
                src="https://pub-b33108412309406a9a941ddc51e9a5b9.r2.dev/Weber-Kunststaofftechnik/weber-logo-clean.webp" 
                alt="Kunststofftechnik Weber GmbH" 
                className="h-11 sm:h-12 md:h-14 w-auto object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] group-hover:opacity-90 transition-opacity"
              />
            </a>

            {/* Die 3 Kernbereiche: Produkte · Werkstoffe · Anwendungsgebiete */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <a
                href="/produkte"
                onClick={(e) => handleNav(e, '/produkte')}
                className="inline-flex items-center px-3 py-1.5 rounded-lg bg-white/5 hover:bg-emerald-600/30 border border-white/15 hover:border-emerald-400/50 text-white font-semibold text-xs transition-all"
              >
                <span>Produkte</span>
              </a>
              <a
                href="/werkstoffe"
                onClick={(e) => handleNav(e, '/werkstoffe')}
                className="inline-flex items-center px-3 py-1.5 rounded-lg bg-white/5 hover:bg-emerald-600/30 border border-white/15 hover:border-emerald-400/50 text-white font-semibold text-xs transition-all"
              >
                <span>Werkstoffe</span>
              </a>
              <a
                href="/anwendungsgebiete"
                onClick={(e) => handleNav(e, '/anwendungsgebiete')}
                className="inline-flex items-center px-3 py-1.5 rounded-lg bg-white/5 hover:bg-emerald-600/30 border border-white/15 hover:border-emerald-400/50 text-white font-semibold text-xs transition-all"
              >
                <span>Anwendungsgebiete</span>
              </a>
            </div>

            <p className="text-neutral-400 text-xs leading-relaxed max-w-sm pt-1">
              Gegründet 1967 als Handwerksbetrieb im Bereich der Thermoplast- und Verbundbehälterfertigung am Hauptsitz Minden – heute: europäischer Marktführer für thermoplastischen Behälter- und Apparatebau.
            </p>
          </div>

          {/* Col 2: Navigation & Leistungsbereiche */}
          <div className="md:col-span-3 space-y-2 text-xs">
            <div className="text-white font-bold mb-3 uppercase tracking-wider text-[11px] text-emerald-400 font-mono">
              Navigation & Bereiche
            </div>
            <ul className="space-y-2 text-neutral-300">
              <li>
                <a 
                  href="/produkte" 
                  onClick={(e) => handleNav(e, '/produkte')}
                  className="hover:text-emerald-300 transition-colors flex items-center gap-1.5"
                >
                  <ArrowRight className="w-3 h-3 text-emerald-400" />
                  <span>Produkte & Behälterbau</span>
                </a>
              </li>
              <li>
                <a 
                  href="/werkstoffe" 
                  onClick={(e) => handleNav(e, '/werkstoffe')}
                  className="hover:text-emerald-300 transition-colors flex items-center gap-1.5"
                >
                  <ArrowRight className="w-3 h-3 text-emerald-400" />
                  <span>Werkstoffe & Beständigkeit</span>
                </a>
              </li>
              <li>
                <a 
                  href="/anwendungsgebiete" 
                  onClick={(e) => handleNav(e, '/anwendungsgebiete')}
                  className="hover:text-emerald-300 transition-colors flex items-center gap-1.5"
                >
                  <ArrowRight className="w-3 h-3 text-emerald-400" />
                  <span>Anwendungsgebiete & Branchen</span>
                </a>
              </li>
              <li>
                <a 
                  href="/ueber-uns" 
                  onClick={(e) => handleNav(e, '/ueber-uns')}
                  className="hover:text-emerald-300 transition-colors flex items-center gap-1.5"
                >
                  <ArrowRight className="w-3 h-3 text-emerald-400" />
                  <span>Über uns & Standorte</span>
                </a>
              </li>
              <li>
                <a 
                  href="/downloads" 
                  onClick={(e) => handleNav(e, '/downloads')}
                  className="hover:text-emerald-300 transition-colors flex items-center gap-1.5"
                >
                  <ArrowRight className="w-3 h-3 text-emerald-400" />
                  <span>Downloads & Zertifikate (PDF)</span>
                </a>
              </li>
              <li>
                <a 
                  href="/karriere" 
                  onClick={(e) => handleNav(e, '/karriere')}
                  className="hover:text-emerald-300 transition-colors flex items-center gap-1.5 text-emerald-400 font-semibold"
                >
                  <ArrowRight className="w-3 h-3 text-emerald-400" />
                  <span>Karriere & Ausbildung</span>
                </a>
              </li>
              <li className="pt-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenRequestModal) {
                      onOpenRequestModal();
                    } else {
                      document.getElementById('anfrage')?.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  className="text-xs font-bold text-white bg-emerald-700/60 hover:bg-emerald-600 px-3 py-1.5 rounded-lg border border-emerald-500/40 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Projekt jetzt anfragen</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Locations & Factory */}
          <div className="md:col-span-2 space-y-2 text-xs">
            <div className="text-white font-bold mb-3 uppercase tracking-wider text-[11px] text-emerald-400 font-mono">
              Hauptsitz & Werk
            </div>
            <div className="text-white font-semibold">{COMPANY_FACTS.name}</div>
            <div>{COMPANY_FACTS.address}</div>
            <div className="text-neutral-400 pt-1">
              Versandlager: Harkortdamm 53b, 32429 Minden
            </div>
            <div className="pt-2">
              <a 
                href="/ueber-uns#standorte" 
                onClick={(e) => handleNav(e, '/ueber-uns#standorte')}
                className="text-emerald-400 hover:text-emerald-300 font-semibold underline underline-offset-4"
              >
                Standorte und Niederlassungen &rarr;
              </a>
            </div>
          </div>

          {/* Col 4: Contact & Social Media Links */}
          <div className="md:col-span-3 space-y-4 text-xs">
            <div>
              <div className="text-white font-bold mb-3 uppercase tracking-wider text-[11px] text-emerald-400 font-mono">
                Direktkontakt
              </div>
              <div className="space-y-1">
                <div>
                  Telefon: <a href={`tel:${COMPANY_FACTS.phone.replace(/[^0-9+]/g, '')}`} className="text-white font-semibold hover:text-emerald-300">{COMPANY_FACTS.phone}</a>
                </div>
                <div>
                  E-Mail: <a href={`mailto:${COMPANY_FACTS.salesEmail}`} className="text-white font-semibold hover:text-emerald-300">{COMPANY_FACTS.salesEmail}</a>
                </div>
                <div className="text-neutral-400 pt-0.5">{COMPANY_FACTS.workingHours}</div>
              </div>
            </div>

            {/* Social Media Verlinkung (LinkedIn, Instagram, Facebook, Xing) */}
            <div className="pt-1 space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-neutral-400">
                Folgen Sie uns
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="https://de.linkedin.com/company/kunststofftechnik-weber-gmbh"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-emerald-600/30 border border-white/15 hover:border-emerald-400/50 text-white font-semibold text-xs transition-all"
                  title="Kunststofftechnik Weber auf LinkedIn"
                >
                  <svg className="w-3.5 h-3.5 fill-current text-emerald-400" viewBox="0 0 24 24">
                    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                  </svg>
                  <span>LinkedIn</span>
                </a>

                <a
                  href="https://www.instagram.com/webertalente/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-emerald-600/30 border border-white/15 hover:border-emerald-400/50 text-white font-semibold text-xs transition-all"
                  title="Weber Talente auf Instagram"
                >
                  <svg className="w-3.5 h-3.5 fill-current text-emerald-400" viewBox="0 0 24 24">
                    <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
                  </svg>
                  <span>Instagram</span>
                </a>

                <a
                  href="https://www.facebook.com/p/Kunststofftechnik-Weber-GmbH-100089426387678/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-emerald-600/30 border border-white/15 hover:border-emerald-400/50 text-white font-semibold text-xs transition-all"
                  title="Kunststofftechnik Weber auf Facebook"
                >
                  <svg className="w-3.5 h-3.5 fill-current text-emerald-400" viewBox="0 0 24 24">
                    <path d="M12 2.04c-5.5 0-10 4.49-10 10.02 0 5 3.66 9.15 8.44 9.9v-7H7.9v-2.9h2.54V9.85c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.23.19 2.23.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.45 2.9h-2.33v7a10 10 0 0 0 8.44-9.9c0-5.53-4.5-10.02-10-10.02z" />
                  </svg>
                  <span>Facebook</span>
                </a>

                <a
                  href="https://www.xing.com/pages/kunststofftechnik-weber-gmbh"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-emerald-600/30 border border-white/15 hover:border-emerald-400/50 text-white font-semibold text-xs transition-all"
                  title="Kunststofftechnik Weber auf XING"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                  <span>XING</span>
                </a>
              </div>
            </div>
          </div>

        </div>

        {/* Bottom Bar: Copyright, Legal Links & Discreet Admin Access */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-neutral-400 text-xs">
          <div>
            © {new Date().getFullYear()} {COMPANY_FACTS.name} · Mitteldamm 65a, D-32429 Minden. Alle Rechte vorbehalten.
          </div>

          <div className="flex flex-wrap items-center gap-5 sm:gap-6">
            <a 
              href="/impressum" 
              onClick={(e) => handleNav(e, '/impressum')} 
              className="hover:text-white transition-colors"
            >
              Impressum
            </a>
            <a 
              href="/datenschutz" 
              onClick={(e) => handleNav(e, '/datenschutz')} 
              className="hover:text-white transition-colors"
            >
              Datenschutz
            </a>
            <a 
              href="/agb" 
              onClick={(e) => handleNav(e, '/agb')} 
              className="hover:text-white transition-colors"
            >
              AGB
            </a>
            <a 
              href="/admin" 
              onClick={(e) => handleNav(e, '/admin')} 
              className="inline-flex items-center gap-1 text-neutral-500 hover:text-neutral-300 transition-colors"
              title="CMS Login"
            >
              <Lock className="w-3 h-3" />
              <span>Admin</span>
            </a>
            <button onClick={scrollToTop} className="hover:text-white flex items-center gap-1 ml-2 text-emerald-400 font-semibold cursor-pointer">
              <span>Nach oben</span>
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>
    </footer>
  );
}
