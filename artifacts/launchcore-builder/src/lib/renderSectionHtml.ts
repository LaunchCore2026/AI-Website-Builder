import { Section, GlobalSettings } from "@workspace/api-client-react";

export function renderSectionHtml(section: Section, globalSettings: GlobalSettings): string {
  const { primaryColor, secondaryColor, fontHeading, fontBody, borderRadius, buttonStyle } = globalSettings;
  
  const [h1, h2] = fontHeading.split('+');
  const [b1] = fontBody.split('+');
  
  const headingFont = h1 || "Inter";
  const bodyFont = b1 || "Inter";
  
  const props = section.props as Record<string, any>;
  
  const getRadius = () => {
    if (borderRadius === 'none') return '0';
    if (borderRadius === 'lg') return '1rem';
    if (borderRadius === 'full') return '9999px';
    return '0.5rem';
  };
  
  const getButtonStyle = () => {
    if (buttonStyle === 'sharp') return 'border-radius: 0;';
    if (buttonStyle === 'pill') return 'border-radius: 9999px;';
    return `border-radius: ${getRadius()};`;
  };

  const wrapHtml = (content: string) => `
    <div style="
      font-family: '${bodyFont}', sans-serif;
      --primary: ${primaryColor};
      --secondary: ${secondaryColor};
      --radius: ${getRadius()};
      box-sizing: border-box;
      padding: 4rem 2rem;
      position: relative;
    ">
      ${content}
    </div>
  `;

  const getHeading = (text: string, level = 2) => `
    <h${level} style="font-family: '${headingFont}', sans-serif; margin-top: 0; margin-bottom: 1rem; color: #111;">
      ${text}
    </h${level}>
  `;

  switch(section.type) {
    case 'Hero':
      return wrapHtml(`
        <div style="max-w-4xl; margin: 0 auto; text-align: center;">
          ${getHeading(props.title || 'Welcome', 1)}
          <p style="font-size: 1.25rem; color: #555; margin-bottom: 2rem;">${props.subtitle || 'Subtitle goes here'}</p>
          ${props.ctaText ? `<button style="background: var(--primary); color: white; border: none; padding: 1rem 2rem; font-size: 1rem; font-weight: bold; cursor: pointer; ${getButtonStyle()}">${props.ctaText}</button>` : ''}
        </div>
      `);
    case 'About':
    case 'Features':
    case 'Services':
      return wrapHtml(`
        <div style="max-width: 1200px; margin: 0 auto;">
          <div style="text-align: center; margin-bottom: 3rem;">
            ${getHeading(props.title || section.type)}
            ${props.description ? `<p style="color: #666; max-width: 600px; margin: 0 auto;">${props.description}</p>` : ''}
          </div>
          ${props.items && Array.isArray(props.items) ? `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 2rem;">
              ${props.items.map((item: any) => `
                <div style="padding: 2rem; background: #f9f9f9; border-radius: var(--radius);">
                  ${item.title ? getHeading(item.title, 3) : ''}
                  ${item.description ? `<p style="color: #666; margin: 0;">${item.description}</p>` : ''}
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `);
    default:
      return wrapHtml(`
        <div style="max-width: 1200px; margin: 0 auto; text-align: center;">
          ${getHeading(props.title || section.type)}
          <p style="color: #666;">Render implementation pending for ${section.type}</p>
        </div>
      `);
  }
}

export function buildFullHtml(sections: Section[], globalSettings: GlobalSettings): string {
  const sectionsHtml = sections.map(s => renderSectionHtml(s, globalSettings)).join('\n');
  const [h1, h2] = globalSettings.fontHeading.split('+');
  const [b1] = globalSettings.fontBody.split('+');
  
  const headingFont = h1 || "Inter";
  const bodyFont = b1 || "Inter";
  
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link href="https://fonts.googleapis.com/css2?family=${headingFont.replace(' ', '+')}:wght@400;600;700&family=${bodyFont.replace(' ', '+')}:wght@400;500;600&display=swap" rel="stylesheet">
  <style>
    body { margin: 0; padding: 0; background: #ffffff; color: #1a1a1a; font-family: '${bodyFont}', sans-serif; }
    * { box-sizing: border-box; }
    h1, h2, h3, h4, h5, h6 { font-family: '${headingFont}', sans-serif; }
  </style>
</head>
<body>
  ${sectionsHtml}
</body>
</html>
  `;
}