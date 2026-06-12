import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CvDocument } from '../../../src/features/cv/CvDocument';

describe('CvDocument', () => {
  it('marks the paper with the selected CV accent', () => {
    render(
      <CvDocument
        title="Frontend Developer"
        accent="green"
        content={{
          personalDetails: {
            fullName: 'Alice Doe',
            email: 'alice@example.com'
          },
          summary: 'Builds polished web applications.',
          education: [],
          workExperience: [],
          skills: [],
          languages: [],
          links: []
        }}
      />
    );

    const paper = screen.getByRole('article');
    expect(paper).toHaveClass('doc');
    expect(paper).toHaveAttribute('data-cv-accent', 'green');
  });
});
