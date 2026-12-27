// HugoBlox bundles this file after Mermaid. Its parser needs sRGB, while
// Tailwind 4 supplies full CSS colors (including OKLCH) or RGB channels.
(() => {
  const style = getComputedStyle(document.documentElement);
  const ctx = document.createElement('canvas').getContext('2d');
  function color(name, fallback) {
    const value = style.getPropertyValue('--color-' + name).trim();
    if (!ctx || !value) return fallback;
    ctx.fillStyle = fallback;
    ctx.fillStyle = CSS.supports('color', value) ? value : 'rgb(' + value + ')';
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return 'rgb(' + [r, g, b].join(', ') + ')';
  }
  window.mermaid.initialize({
    theme: 'base',
    themeVariables: {
      background: color('neutral-50', '#fafafa'),
      primaryColor: color('primary-200', '#bfdbfe'),
      secondaryColor: color('secondary-200', '#a5f3fc'),
      tertiaryColor: color('neutral-100', '#f5f5f5'),
      primaryBorderColor: color('primary-400', '#60a5fa'),
      secondaryBorderColor: color('secondary-400', '#22d3ee'),
      tertiaryBorderColor: color('neutral-400', '#a3a3a3'),
      lineColor: color('neutral-600', '#525252'),
      fontFamily: style.fontFamily,
      fontSize: '16px',
    },
  });
})();
