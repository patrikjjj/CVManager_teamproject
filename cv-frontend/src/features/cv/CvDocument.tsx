import { useLayoutEffect, useRef, useState } from 'react';
import {
  CvContent, EducationEntry, LanguageEntry, LinkEntry, PersonalDetails, SkillEntry, WorkEntry
} from './cvApi';
import type { CvAccent } from './cvTheme';

// A4 paper width at 96dpi. The .doc surface is sized to this; the preview wrapper
// scales it down to fit narrower columns while keeping the page proportions.
const A4_WIDTH = 794;

function joinParts(parts: (string | number | undefined)[], separator = ' – ') {
  return parts.filter((part) => part !== undefined && part !== '' && part !== null).join(separator);
}

type CvDocumentProps = {
  title: string;
  content?: CvContent;
  accent?: CvAccent;
};

export function CvDocument({ title, content, accent = 'blue' }: CvDocumentProps) {
  const pd = content?.personalDetails ?? {};
  const summary = content?.summary?.trim();
  const work = content?.workExperience ?? [];
  const education = content?.education ?? [];
  const skills = content?.skills ?? [];
  const languages = content?.languages ?? [];
  const links = content?.links ?? [];

  const isEmpty =
    !summary &&
    work.length === 0 &&
    education.length === 0 &&
    skills.length === 0 &&
    languages.length === 0 &&
    links.length === 0 &&
    !pd.fullName && !pd.email && !pd.phone && !pd.location;

  if (isEmpty) {
    return (
      <div className="doc doc-empty" data-cv-accent={accent}>
        <p className="empty-state-title">This CV is empty</p>
        <p className="muted">Open the editor to add your details, experience, and skills.</p>
      </div>
    );
  }

  // Everything is stacked in one full-width column so each section gets room to
  // breathe; skills and languages wrap horizontally instead of a cramped rail.
  return (
    <article className="doc" data-cv-accent={accent}>
      <DocHeader title={title} personalDetails={pd} />

      <div className="doc-body">
        {summary ? (
          <DocSection title="Summary">
            <p className="doc-p">{summary}</p>
          </DocSection>
        ) : null}
        {work.length > 0 ? <WorkExperienceSection entries={work} /> : null}
        {education.length > 0 ? <EducationSection entries={education} /> : null}
        {skills.length > 0 ? <SkillsSection skills={skills} /> : null}
        {languages.length > 0 ? <LanguagesSection languages={languages} /> : null}
        {links.length > 0 ? <LinksSection links={links} /> : null}
      </div>
    </article>
  );
}

/**
 * Renders the A4 CV document scaled to fit its container width. Used for the live
 * editor preview, where the full 794px sheet wouldn't fit beside the form. The
 * sheet keeps its real proportions and grows in height as content is added.
 */
export function CvPaperPreview({ title, content, accent = 'blue' }: CvDocumentProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [frameHeight, setFrameHeight] = useState<number>();

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const canvas = canvasRef.current;
    if (!frame || !canvas) return;

    const measure = () => {
      const available = frame.clientWidth;
      if (!available) return;
      const nextScale = Math.min(1, available / A4_WIDTH);
      setScale(nextScale);
      setFrameHeight(canvas.offsetHeight * nextScale);
    };

    measure();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [title, content]);

  return (
    <div className="cv-paper-frame" ref={frameRef} style={{ height: frameHeight }}>
      <div className="cv-paper-canvas" ref={canvasRef} style={{ transform: `scale(${scale})` }}>
        <CvDocument title={title} content={content} accent={accent} />
      </div>
    </div>
  );
}

function DocHeader({ title, personalDetails }: { title: string; personalDetails: PersonalDetails }) {
  return (
    <header className="doc-head">
      <div>
        <h1 className="doc-name">{personalDetails.fullName || title}</h1>
        {personalDetails.fullName ? <span className="doc-role">{title}</span> : null}
      </div>
      <div className="doc-contact">
        {personalDetails.email ? <span>{personalDetails.email}</span> : null}
        {personalDetails.phone ? <span>{personalDetails.phone}</span> : null}
        {personalDetails.location ? <span>{personalDetails.location}</span> : null}
      </div>
    </header>
  );
}

function WorkExperienceSection({ entries }: { entries: WorkEntry[] }) {
  return (
    <DocSection title="Work experience">
      {entries.map((w, i) => (
        <div className="doc-exp" key={i}>
          <div className="doc-exp-head">
            <strong>{w.title || 'Role'}</strong>
            <span className="doc-dates">{joinParts([w.startDate, w.endDate])}</span>
          </div>
          {w.employer ? <span className="doc-co">{w.employer}</span> : null}
          {w.description ? <p className="doc-p doc-exp-text">{w.description}</p> : null}
        </div>
      ))}
    </DocSection>
  );
}

function EducationSection({ entries }: { entries: EducationEntry[] }) {
  return (
    <DocSection title="Education">
      {entries.map((e, i) => (
        <div className="doc-exp" key={i}>
          <div className="doc-exp-head">
            <strong>{joinParts([e.degree, e.field]) || 'Studies'}</strong>
            <span className="doc-dates">{joinParts([e.startYear, e.endYear], '–')}</span>
          </div>
          {e.institution ? <span className="doc-co">{e.institution}</span> : null}
        </div>
      ))}
    </DocSection>
  );
}

function SkillsSection({ skills }: { skills: SkillEntry[] }) {
  return (
    <DocSection title="Skills">
      <ul className="doc-tags">
        {skills.map((s, i) => (
          <li key={i}>
            {s.name}
            {s.level ? <span className="doc-tag-meta">{s.level}</span> : null}
          </li>
        ))}
      </ul>
    </DocSection>
  );
}

function LanguagesSection({ languages }: { languages: LanguageEntry[] }) {
  return (
    <DocSection title="Languages">
      <ul className="doc-tags">
        {languages.map((l, i) => (
          <li key={i}>
            {l.name}
            {l.proficiency ? <span className="doc-tag-meta">{l.proficiency}</span> : null}
          </li>
        ))}
      </ul>
    </DocSection>
  );
}

function LinksSection({ links }: { links: LinkEntry[] }) {
  return (
    <DocSection title="Links">
      <ul className="doc-links">
        {links.map((l, i) => (
          <li key={i}>
            {l.url ? (
              <a href={l.url} target="_blank" rel="noopener noreferrer">{l.label || l.url}</a>
            ) : (
              l.label
            )}
          </li>
        ))}
      </ul>
    </DocSection>
  );
}

function DocSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="doc-sec">
      <h3 className="doc-sec-title">{title}</h3>
      {children}
    </section>
  );
}
