import type { pinType } from "./pin-model.ts";

type Kind = NonNullable<ReturnType<typeof pinType>> | "File";

// Decorative artwork from the already-visible label, never a live widget,
// document excerpt or automatic file request. No thumbnail state to share.
function artwork(kind: Kind, name: string) {
	const ext = kind === "File" ? /\.([a-z0-9]{1,7})$/i.exec(name)?.[1]?.toLowerCase() : undefined;
	if (kind === "Canvas") return "canvas";
	if (kind === "Mini app") {
		if (/dashboard|usage|analytics|metrics|stats|chart|budget/i.test(name)) return "chart";
		if (/sound|audio|mixer|podcast|waveform/i.test(name)) return "audio";
		if (/list|tasks?|todo|check/i.test(name)) return "list";
		if (/time|clock|stopwatch|duration/i.test(name)) return "clock";
		return "app";
	}
	if (ext && /^(mp3|wav|flac|ogg|m4a|aac)$/.test(ext)) return "audio";
	if (ext && /^(csv|xlsx?|tsv|ods|numbers)$/.test(ext)) return "table";
	if (ext && /^(png|jpe?g|gif|webp|svg|avif|heic)$/.test(ext)) return "picture";
	if (ext && /^(js|tsx?|jsx|py|json|html|css|sh|rs|go|java|swift)$/.test(ext)) return "code";
	if (/\b(video|screenplay|film|storyboard|drehbuch)\b/i.test(name) || (ext && /^(mov|mp4|webm)$/.test(ext)))
		return "film";
	return "page";
}

const colors = ["#4866dd", "#0c8b87", "#b44b74", "#7651ce", "#c85b2e", "#2777ab"];
function tint(name: string) {
	let hash = 0;
	for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
	return colors[hash % colors.length];
}

export function PinCover({ kind, name }: { kind: Kind; name: string }) {
	const art = artwork(kind, name);
	const accent = tint(name);
	const letters = name
		.match(/[\p{L}\p{N}]+/gu)
		?.slice(0, 2)
		.map((word) => Array.from(word)[0])
		.join("")
		.toUpperCase();
	const ext = kind === "File" ? /\.([a-z0-9]{1,7})$/i.exec(name)?.[1]?.toUpperCase() : undefined;
	return (
		<span className="ro-pin-cover" data-cover={art} aria-hidden="true" style={{ color: accent }}>
			<svg
				viewBox="0 0 64 64"
				fill="none"
				strokeLinecap="round"
				strokeLinejoin="round"
				focusable="false"
				aria-hidden="true"
			>
				{art === "chart" && (
					<>
						<path stroke="#fff" strokeOpacity=".23" d="M0 16H64M0 32H64M0 48H64M16 0V64M32 0V64M48 0V64" />
						<path fill="#4edbfb" opacity=".55" d="M0 48L15 34L27 40L45 20L64 25V64H0Z" />
						<path stroke="#fff" strokeWidth="3.5" d="M-2 50L15 34L27 40L45 20L66 25" />
						<circle cx="45" cy="20" r="5" fill="#ffce58" stroke="#fff" strokeWidth="2.5" />
					</>
				)}
				{art === "audio" && (
					<path stroke="#fff" strokeWidth="4" d="M11 30v5M18 22v20M25 14v36M32 24v16M39 18v28M46 26v12M53 30v4" />
				)}
				{art === "clock" && (
					<>
						<circle cx="32" cy="32" r="22" fill="#fff" />
						<path fill="#ffc861" d="M32 13A19 19 0 0 1 48 42L32 32Z" />
						<path stroke="#422846" strokeWidth="3.5" d="M32 18V32L43 39" />
						<circle fill="#422846" cx="32" cy="32" r="3" />
					</>
				)}
				{art === "list" && (
					<g stroke="#fff" strokeWidth="3.5">
						<path d="M12 18l4 4 7-8m-11 18 4 4 7-8M31 18h20M31 32h17M31 46h13" />
						<circle cx="17" cy="46" r="4" strokeWidth="2.5" opacity=".7" />
					</g>
				)}
				{art === "app" && (
					<>
						<path fill="#fff" opacity=".13" d="M0 0H64C54 6 55 42 0 50Z" />
						<text x="32" y="41" textAnchor="middle" fill="white" fontSize="25" fontWeight="650">
							{letters || "✦"}
						</text>
					</>
				)}
				{art === "canvas" && (
					<>
						<rect x="11" y="12" width="26" height="26" rx="6" transform="rotate(-10 24 25)" fill="#ffae47" />
						<circle cx="41" cy="36" r="14" fill="#8262e4" />
						<path stroke="#243459" strokeWidth="3" d="M12 53C15 36 42 18 33 32S20 52 50 21" />
					</>
				)}
				{art === "picture" && (
					<>
						<circle cx="45" cy="17" r="8" fill="#fff6b8" />
						<path fill="#2a948c" d="M0 46L20 21L52 58H0Z" />
						<path fill="#165380" d="M0 55L20 42L31 48L48 29L64 45V64H0Z" />
					</>
				)}
				{art === "code" && (
					<path stroke="#97f4d0" strokeWidth="3.5" d="M20 22L10 32L20 42M44 22L54 32L44 42M37 15L27 49" />
				)}
				{art === "table" && (
					<>
						<rect x="10" y="13" width="44" height="38" rx="4" fill="#fff" />
						<path stroke="#9ad6be" strokeWidth="2" d="M11 22H53M11 32H53M11 42H53M24 13V51M39 13V51" />
						<rect x="24" y="32" width="15" height="10" stroke="#057f60" strokeWidth="2" fill="#cdfae3" />
					</>
				)}
				{(art === "page" || art === "film") && (
					<>
						<path fill="#fff" stroke="#b3bac7" d="M12 1H43L56 14V59Q56 63 52 63H12Q8 63 8 59V5Q8 1 12 1Z" />
						<path fill="#d7dee7" d="M43 1V11Q43 14 46 14H56Z" />
						<path stroke="currentColor" strokeWidth="4" d="M17 15H33" />
						<path stroke="#adb5c2" strokeWidth="2.5" d="M17 24H46M17 30H43M17 36H47M17 42H36M17 48H45" />
						{art === "film" ? (
							<g transform="translate(32 36) rotate(-5)">
								<rect width="30" height="25" rx="4" fill="#242739" />
								<path stroke="#fff" strokeWidth="3" strokeLinecap="butt" d="M5 0L9 6M13 0L17 6M21 0L25 6" />
								<path d="M12 10L21 15L12 20Z" fill="#ffce70" />
							</g>
						) : (
							ext && (
								<>
									<rect x="13" y="40" width="44" height="17" rx="3" fill="currentColor" />
									<text
										x="35"
										y="52"
										textAnchor="middle"
										fontSize={ext.length > 5 ? "7" : "10"}
										fontWeight="700"
										fill="#fff"
									>
										{ext}
									</text>
								</>
							)
						)}
					</>
				)}
			</svg>
		</span>
	);
}
