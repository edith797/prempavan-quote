// Loaded on first use: it is about half of the app's code, and downloading it
// upfront made every visit slower and more likely to fail.
export async function loadPdfTool() {
  try {
    return (await import("html2pdf.js")).default;
  } catch (error) {
    console.error("Could not load the PDF tool:", error);
    throw new Error(
      "The PDF tool could not be downloaded. Check your internet connection, refresh the page and try again.",
    );
  }
}
