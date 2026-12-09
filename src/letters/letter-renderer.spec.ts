import { LetterRenderError, renderLetter } from './letter-renderer';

const values = {
  name: 'Rahim',
  type: 'Annual Leave',
  from: '2026-12-14',
  to: '2026-12-15',
  days: '2',
};

describe('renderLetter', () => {
  it('LM-FR-07 replaces every placeholder, also with inner spaces', () => {
    const out = renderLetter('{{name}}|{{ type }}|{{from}}|{{to}}|{{days}}', values);
    expect(out).toBe('Rahim|Annual Leave|2026-12-14|2026-12-15|2');
  });

  it('LM-E-08 a missing value is refused and names the field', () => {
    expect.assertions(2);
    try {
      renderLetter('{{name}} {{type}}', { ...values, type: '  ' });
    } catch (error) {
      expect(error).toBeInstanceOf(LetterRenderError);
      expect((error as LetterRenderError).fields[0].field).toBe('type');
    }
  });

  it('LM-E-08 an undefined value is refused', () => {
    expect(() => renderLetter('{{days}}', { ...values, days: undefined })).toThrow(
      LetterRenderError,
    );
  });

  it('LM-E-08 an unknown placeholder in the template is refused', () => {
    expect(() => renderLetter('{{salary}}', values)).toThrow(/unknown placeholder/i);
  });

  it('LM-E-08 a value with braces is printed literally and never re-interpreted', () => {
    const out = renderLetter('<p>{{name}}</p>', { ...values, name: '{{type}} {{x}}' });
    expect(out).not.toContain('{{');
    expect(out).toBe('<p>&#123;&#123;type&#125;&#125; &#123;&#123;x&#125;&#125;</p>');
  });

  it('LM-FR-07 HTML in a value is escaped', () => {
    const out = renderLetter('<p>{{name}}</p>', { ...values, name: '<script>alert("x")</script>' });
    expect(out).not.toContain('<script>');
    expect(out).toContain('&lt;script&gt;');
  });

  it('LM-E-09 Bangla text passes through unchanged', () => {
    expect(renderLetter('{{name}}', { ...values, name: 'রাকিব হাসান' })).toBe('রাকিব হাসান');
  });

  it('LM-E-08 a stray double brace in the template itself is refused', () => {
    expect(() => renderLetter('oops {{ not closed', values)).toThrow(LetterRenderError);
  });
});
