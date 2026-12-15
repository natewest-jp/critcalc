/**
 * What every PNG export shares besides its scene (`exportScene.ts`) and its
 * faces (`exportFonts.ts`): the site's lockup, loading images, and handing
 * over the finished file. The timeline's export and the Tracker's share card
 * both read it.
 */

/** An image, or null when it won't load (the export draws on without it). */
export function loadImage(src: string): Promise<HTMLImageElement | null> {
	return new Promise((resolve) => {
		const img = new Image();
		img.onload = () => resolve(img);
		img.onerror = () => resolve(null);
		img.src = src;
	});
}

export const LOGO_SRC = '/critcalc-logo-white.svg';
/** 🎛️ The wordmark's weight on the PNG — Nate's to set by eye. The chrome
 *  draws 500 (--fw-medium) with `-webkit-font-smoothing: antialiased`, which a
 *  canvas cannot ask for, so the same 500 reads HEAVIER here. Bitter is a
 *  variable font, so any weight between its stops renders. ↻ 500 → 450
 *  (⚓ Nate, 2026-10-18: "450 or even 400"), ↻ 450 → 400 the same day: 450
 *  still read heavier. */
const BRAND_WEIGHT_PNG = 400;
const BRAND_MARK = 1.5714; // the mark's height ÷ the wordmark's (TopBar `.tb-logo`)
const BRAND_GAP = 6; // 0.35rem

/** The lockup's height for a wordmark of `size`. */
export const lockupHeight = (size: number) => Math.round(size * BRAND_MARK);

const brandFont = (size: number) =>
	`${BRAND_WEIGHT_PNG} ${size}px "Bitter Variable", Bitter, serif`;
const logoWidth = (logo: HTMLImageElement, size: number) =>
	(logo.naturalWidth / logo.naturalHeight) * lockupHeight(size);

/** The lockup's width for a wordmark of `size`, to set it against a right edge. */
export function lockupWidth(
	ctx: CanvasRenderingContext2D,
	logo: HTMLImageElement | null | undefined,
	size: number
): number {
	ctx.save();
	ctx.font = brandFont(size);
	if ('letterSpacing' in ctx) ctx.letterSpacing = `${size * 0.02}px`;
	const w = ctx.measureText('critcalc.app').width;
	ctx.restore();
	return w + (logo ? logoWidth(logo, size) + BRAND_GAP : 0);
}

/** The chrome's own lockup, mark and wordmark, its top left at `x`, `y`. */
export function paintLockup(
	ctx: CanvasRenderingContext2D,
	logo: HTMLImageElement | null | undefined,
	x: number,
	y: number,
	size: number
) {
	ctx.save();
	const h = lockupHeight(size);
	if (logo) {
		ctx.globalAlpha = 0.85; // the chrome's resting alpha
		ctx.drawImage(logo, x, y + size * -0.18 + 2, logoWidth(logo, size), h);
		ctx.globalAlpha = 1;
		x += logoWidth(logo, size) + BRAND_GAP;
	}
	ctx.font = brandFont(size);
	// --ls-tight (0.02em), as TopBar's `.tb-wordmark` tracks it. ⚠ Unset, the
	// wordmark drew untracked (or kept a stale spacing from the label before
	// it), which read as a HEAVIER wordmark than the chrome's (⚓ Nate,
	// 2026-10-18).
	if ('letterSpacing' in ctx) ctx.letterSpacing = `${size * 0.02}px`;
	ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
	ctx.textAlign = 'left';
	ctx.textBaseline = 'middle';
	ctx.fillText('critcalc.app', x, y + h / 2);
	ctx.restore();
}

/** The canvas as a PNG. Thrown errors here are logged, never shown. */
export function canvasPng(canvas: HTMLCanvasElement): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob((blob) => {
			if (blob) resolve(blob);
			else reject(new Error('toBlob failed'));
		}, 'image/png');
	});
}

/**
 * Deliver the PNG. mode 'copy' tries the clipboard and silently falls back to
 * a download when the browser refuses; mode 'download' goes straight to disk.
 * Returns what actually happened.
 */
export async function deliverPng(
	blob: Blob,
	filename: string,
	mode: 'copy' | 'download'
): Promise<'copied' | 'downloaded'> {
	if (mode === 'copy') {
		try {
			if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
				await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
				return 'copied';
			}
		} catch {
			// fall through to download
		}
	}
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	a.click();
	URL.revokeObjectURL(url);
	return 'downloaded';
}
