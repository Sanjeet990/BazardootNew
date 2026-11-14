/**
 * Utility to set document title and standard meta tags for any page/view.
 * Conforms to the project guideline: "Any new page must have title and header meta tags."
 */
export function setPageMeta({ title, description, keywords }) {
  if (title) {
    document.title = title.includes('Bazardoot') ? title : `${title} | Bazardoot`;
  }

  const updateMetaTag = (selector, attribute, value) => {
    if (!value) return;
    let element = document.querySelector(selector);
    if (!element) {
      element = document.createElement('meta');
      if (selector.startsWith('meta[name=')) {
        const name = selector.match(/meta\[name="([^"]+)"\]/)[1];
        element.setAttribute('name', name);
      } else if (selector.startsWith('meta[property=')) {
        const prop = selector.match(/meta\[property="([^"]+)"\]/)[1];
        element.setAttribute('property', prop);
      }
      document.head.appendChild(element);
    }
    element.setAttribute(attribute, value);
  };

  if (description) {
    updateMetaTag('meta[name="description"]', 'content', description);
    updateMetaTag('meta[property="og:description"]', 'content', description);
  }

  if (keywords) {
    updateMetaTag('meta[name="keywords"]', 'content', keywords);
  }

  if (title) {
    updateMetaTag('meta[property="og:title"]', 'content', document.title);
  }
}
