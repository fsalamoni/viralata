import { describe, it, expect } from 'vitest';
import { safeHttpUrl, blockScriptLinks } from './externalUrl';
import { isInAppBrowser } from './inAppBrowser';

describe('safeHttpUrl', () => {
  it.each([
    ['https://ong.org/doe', 'https://ong.org/doe'],
    [' www.ong.org ', 'https://www.ong.org/'],
    ['ong.org:8080/x', 'https://ong.org:8080/x'],
  ])('aceita %s', (input, out) => expect(safeHttpUrl(input)).toBe(out));

  it.each([
    'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x',
    'https://user:pw@ong.org', 'pix@ong.org', '123.456.789-00', '11 99999-9999', 'Pix da ONG', '', null,
  ])('recusa %s', (input) => expect(safeHttpUrl(input)).toBe(''));
});

describe('blockScriptLinks', () => {
  it('cancela o clique em javascript: e deixa passar https', () => {
    blockScriptLinks();
    document.body.innerHTML = '<a id="bad" href=" JavaScript:void(0)"><b>x</b></a><a id="ok" href="https://ong.org">y</a>';
    const click = (el) => {
      const e = new MouseEvent('click', { bubbles: true, cancelable: true });
      let blocked;
      const probe = (ev) => { blocked = ev.defaultPrevented; ev.preventDefault(); };
      window.addEventListener('click', probe, { once: true });
      el.dispatchEvent(e);
      return blocked;
    };
    expect(click(document.querySelector('#bad b'))).toBe(true);
    expect(click(document.querySelector('#ok'))).toBe(false);
  });
});

describe('isInAppBrowser', () => {
  it('reconhece o Instagram e não confunde com o Chrome', () => {
    expect(isInAppBrowser('Mozilla/5.0 (iPhone) AppleWebKit Mobile/15E148 Instagram 300.0')).toBe(true);
    expect(isInAppBrowser('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36')).toBe(false);
  });
});
