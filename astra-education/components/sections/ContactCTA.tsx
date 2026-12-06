'use client';

import Link from 'next/link';
import { ArrowRight, Mail, Phone } from 'lucide-react';
import SectionLabel from '@/components/ui/SectionLabel';
import { home } from '@/content/home';
import { site } from '@/content/site';

interface ContactCTAProps {
  surface?: 'base' | 'surface';
}

export default function ContactCTA({ surface = 'surface' }: ContactCTAProps) {
  const { contactCta } = home;
  const sectionBg = surface === 'surface' ? 'bg-surface border-t border-elevated' : 'bg-base';

  return (
    <section
      className={`${sectionBg} py-16 sm:py-20 lg:py-24`}
      aria-labelledby="cta-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white border border-elevated rounded-2xl p-6 sm:p-12 text-center max-w-4xl mx-auto shadow-sm">
          <SectionLabel text={contactCta.sectionLabel} />
          <h2 id="cta-heading" className="heading-2 text-navy mb-4 max-w-[680px] mx-auto">
            {contactCta.heading}
          </h2>
          <p className="body-3 text-muted mb-8 max-w-[680px] mx-auto">
            {contactCta.subtext}
          </p>

          <div className="flex flex-wrap justify-center gap-x-6 gap-y-3 mb-8">
            <a
              href={`mailto:${site.contact.email}`}
              className="flex items-center gap-2 body-5 text-navy hover:text-accent transition-colors duration-300 ease-base"
            >
              <Mail size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{site.contact.email}</span>
            </a>
            {site.contact.phones.map((num) => (
              <a
                key={num}
                href={`tel:${num.replace(/\s/g, '')}`}
                className="flex items-center gap-2 body-5 text-navy hover:text-accent transition-colors duration-300 ease-base"
              >
                <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>{num}</span>
              </a>
            ))}
          </div>

          <div>
            <Link href={contactCta.button.href} className="btn-primary w-full sm:w-auto justify-center">
              <span>{contactCta.button.label}</span>
              <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
