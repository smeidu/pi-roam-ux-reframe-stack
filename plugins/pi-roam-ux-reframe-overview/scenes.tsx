import { useId } from "react";

function trees(x: number, y: number, n: number, h: number, c: string) {
	return Array.from({ length: n }, (_, i) => {
		const k = (i * 9) / n,
			l = h * (0.25 + 0.75 * (Math.abs(Math.sin(i * 53.917 + 1.357) * 557.89) % 1));
		return (
			<path
				key={x + k}
				transform={`translate(${x + i * 6} ${y - Math.sin(k / 4) * 9}) scale(${l / 30})`}
				fill={c}
				d="M-7 0l4-8h-3l4-8h-2l4-15 4 15H2l4 8H3l4 8Z"
			/>
		);
	});
}
export function Lake() {
	const sky = useId(),
		fade = useId();
	return (
		<svg aria-hidden="true" viewBox="0 0 700 220" preserveAspectRatio="xMidYMid slice">
			<defs>
				<linearGradient id={sky} x2="0%" y2="100%">
					<stop stopColor="#b9dfdc" />
					<stop offset=".59" stopColor="#ffe3bf" />
				</linearGradient>
				<linearGradient id={fade}>
					<stop stopColor="#f3f0e2" />
					<stop offset=".43" stopColor="#f3f0e2" stopOpacity="0" />
				</linearGradient>
			</defs>
			<path fill={`url(#${sky})`} d="M0 0H700V220H0Z" />
			<circle cx="462" cy="90" r="58" fill="#ffbc53" />
			<path
				fill="#fff4d8"
				d="M150 80h160q-21-9-40-7-32-37-64-4-20-4-56 11M540 47h202q-28-20-69-13-39-29-85 3-26-2-48 10M280 41h103q-25-10-47-5-31-3-56 5"
			/>
			<path fill="#bbbac4" d="M20 136 193 61l72 28 59-15 61 19 35 14 66 8 76-31 70-18 70-45v124H0Z" />
			<path fill="#829ea7" d="m0 121 171-22 63-24 63 22 38 3 70 28 101-9 54-19 34-1 50-30 57-10v91H0Z" />
			<path fill="#3e8181" d="m0 126 222-25 43-9 36 21 91 23 106-4 89-22 59-7 54-20v68H0Z" />
			<path fill="#207272" d="M0 138q107-55 252-23l104 26zM509 139l94-19 98-30v60Z" />
			<path fill="#8ac6bc" d="M0 139h700v81H0z" />
			<path
				fill="#fbe3ad"
				d="M390 139h151l-66 6 36 2-82 5 62 4-50 4 71 3-41 4 37 4-89-3 12-6-38-4 29-8-34-4 32-3Z"
			/>
			{Array.from({ length: 64 }, (_, i) => {
				const x = 230 + ((i * 179) % 490),
					y = 140 + ((i * 31) % 78);
				return (
					<rect
						key={x}
						x={x}
						y={y}
						width={4 + ((i * 71) % 60)}
						height={(i % 3) + 1}
						rx="1"
						fill={["#f5e8c1", "#499c94", "#c6e2ca"][i % 3]}
						opacity=".7"
					/>
				);
			})}
			<path fill="#26685b" d="m55 108 197 24 78 19 57 9H0Z" />
			{trees(212, 143, 18, 35, "#26685b")}
			{trees(581, 139, 23, 48, "#185c58")}
			<path fill="#185c58" d="m518 145 79-19 107-12v33Z" />
			<path fill="#135452" d="M305 220q132-29 208-17 50-4 100-31l87-11v59Z" />
			{trees(615, 187, 17, 75, "#135452")}
			<path fill="#0e3738" d="M475 220q146-55 225-30v30Z" />
			{trees(650, 203, 10, 105, "#0e3738")}
			<g transform="translate(452 125)">
				<path d="M-25 47h52l-9 8h-32Z" fill="#23383d" />
				<path stroke="#29393d" strokeWidth="1.7" d="M2-8v55" />
				<path d="M0-6-20 42H0Z" fill="#fffde9" />
				<path fill="#ff835a" d="M5 4q16 22 18 37H5Z" />
				<path fill="#e65042" d="M2-8-9-5 2-2Z" />
			</g>
			<g stroke="#154846" strokeWidth="2.2" fill="none" strokeLinecap="round">
				<path d="m359 48q8 0 11 6 5-8 13-9m-45 19q6-1 9 4 4-6 10-7m34-32q6 1 8 5 4-6 10-6" />
			</g>
			<path fill={`url(#${fade})`} d="M0 0h700v220H0Z" />
		</svg>
	);
}
export function Orbit() {
	return (
		<svg aria-hidden="true" viewBox="0 0 550 110">
			{Array.from({ length: 48 }, (_, i) => {
				const x = (i * 97) % 550;
				return (
					<circle key={x} cx={(i * 97) % 550} cy={(i * i * 23) % 110} r={((i % 4) + 1) * 0.36} fill="#ffe4b2" />
				);
			})}
			<g transform="translate(353 57) rotate(-17)">
				<ellipse rx="135" ry="17" fill="none" stroke="#c4b8ff" />
				<circle r="43" fill="#baa5f4" />
				<path fill="#8166b1" d="M-42 9 Q-11 7 37 22Q-7 69 -42 9ZM-40-16Q14-5 41-14L43-2Q-8 0-42-10Z" />
				<path fill="none" stroke="#ffd6a2" strokeWidth="5" d="M-135 0a135 17 0 0 0 270 0" />
			</g>
			<circle cx="213" cy="36" r="9" fill="#ed996b" />
		</svg>
	);
}
// A small library, not generated per task. The signal is always repeated in text.
export function Cover({ kind }: { kind: "draft" | "question" | "work" | "plan" }) {
	const [paper, ink] =
		kind === "plan"
			? ["#f7d8cb", "#903d36"]
			: kind === "draft"
				? ["#ddd8f5", "#534187"]
				: kind === "question"
					? ["#ffe1a4", "#8d451a"]
					: ["#c4e6de", "#17585a"];
	return (
		<svg
			className="ro-cover"
			aria-hidden="true"
			viewBox="0 0 320 108"
			preserveAspectRatio="xMidYMid slice"
			style={{ background: paper, color: ink }}
		>
			<circle
				cx="208"
				cy="35"
				r="53"
				fill={
					kind === "plan" ? "#f49982" : kind === "draft" ? "#b3a5eb" : kind === "question" ? "#feb059" : "#82c8bc"
				}
			/>
			<g fill="none" stroke="currentColor" opacity=".55">
				{Array.from({ length: 7 }, (_, i) => {
					const y = 4 + i * 8;
					return <path key={y} d={`M-5 ${y} Q60 ${y - 12} 84 ${y + 26} T200 ${y + 20} T330 ${y + 45}`} />;
				})}
			</g>
			<g stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" fill="#fff9e2">
				{kind === "plan" ? (
					<g transform="rotate(7 160 55)">
						<path d="M116 22h88v66h-88Z" />
						<path d="M116 41h88M133 15v14m54-14v14M130 53h10m-10 12h10m10-12h11m-11 12h11m11-12h13" />
						<path strokeWidth="5" fill="none" d="m166 73 9 10 24-23" />
					</g>
				) : kind === "draft" ? (
					<g transform="rotate(-8 160 60)">
						<path fill="#a197d5" d="M121 22h66v78h-66Z" />
						<path d="M130 14h64v78h-64Z" />
						<path d="M142 32h19m-19 12h40m-40 12h36m-36 12h20" />
						<path fill="#ffb34e" d="m165 79 4-13 48-36 7 9-48 36Z" />
					</g>
				) : kind === "question" ? (
					<g transform="rotate(7 160 55)">
						<path d="M112 20h92v56h-36l-20 16V76h-36Z" />
						<path fill="none" strokeWidth="6" d="M148 39q1-12 14-9 12 4 2 14l-6 6v3m0 9v1" />
					</g>
				) : (
					<>
						<circle cx="160" cy="54" r="44" />
						<circle cx="160" cy="54" r="36" fill="none" />
						<path d="m142 81 9-33 27-21-9 33Z" />
						<path fill="#ee8762" d="m151 48 27-21-9 33Z" />
						<circle cx="160" cy="54" r="4" />
					</>
				)}
			</g>
		</svg>
	);
}
