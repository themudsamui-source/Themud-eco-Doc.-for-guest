import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

async function captureElementAsPng(element: HTMLElement): Promise<string> {
  const wrapper = element.parentElement;
  const prevTransform = wrapper?.style.transform ?? '';
  const prevTransition = wrapper?.style.transition ?? '';

  if (wrapper) {
    wrapper.style.transition = 'none';
    wrapper.style.transform = 'none';
  }
  element.classList.add('pdf-capture-crisp');

  await new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  );

  try {
    return await toPng(element, {
      quality: 1,
      pixelRatio: 4,
      backgroundColor: '#ffffff',
      cacheBust: false,
    });
  } catch {
    return await toPng(element, {
      quality: 1,
      pixelRatio: 3,
      backgroundColor: '#ffffff',
      skipFonts: true,
    });
  } finally {
    element.classList.remove('pdf-capture-crisp');
    if (wrapper) {
      wrapper.style.transform = prevTransform;
      wrapper.style.transition = prevTransition;
    }
  }
}

export async function exportRegistrationCardToPdf(
  element: HTMLElement,
  fileName: string
): Promise<void> {
  const dataUrl = await captureElementAsPng(element);
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pdf.addImage(dataUrl, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
  pdf.save(fileName);
}

export async function exportMultipleRegistrationCardsToPdf(
  elements: HTMLElement[],
  fileName: string
): Promise<void> {
  if (elements.length === 0) return;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  for (let i = 0; i < elements.length; i++) {
    if (i > 0) {
      pdf.addPage('a4', 'portrait');
    }
    const dataUrl = await captureElementAsPng(elements[i]);
    pdf.addImage(dataUrl, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
  }

  pdf.save(fileName);
}
