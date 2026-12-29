import { Locate, NOT_ASKED, PI_WORKSPACE, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp, Project } from "@earendil-works/pi-roam/v1/coding";
import { HomeApp } from "@earendil-works/pi-roam/v1/home";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	AddIcon,
	ArrowBackIcon,
	ChatBubbleIcon,
	ChevronRightIcon,
	FolderOpenIcon,
	homePath,
	useHeldEach,
	useLinkHref,
	useLinks,
	useMe,
	useMessages,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { RECENT_LIMIT } from "./history.ts";
import { messages } from "./messages.ts";
import { useVisits } from "./visits.tsx";
import styles from "./work.module.css";

export function WorkPage() {
	const me = useMe();
	const pi = useWorkspace(PI_WORKSPACE, ["info"]);
	const { t } = useMessages(messages);
	const href = useLinkHref();
	const info = pi.kind === "ready" ? pi.held.data.info : undefined;
	return (
		<main className={styles.page} data-home-ux-work="">
			<a className={styles.back} href={href(homePath([], HomeApp))}>
				<ArrowBackIcon />
				{t("home")}
			</a>
			<h1>{t("work")}</h1>
			{me === undefined || pi.kind === "loading" ? (
				<output>{t("loading")}</output>
			) : me.kind === "person" && info?.present === true ? (
				<WorkActions workspace={info.workspace} />
			) : (
				<p>{t("unavailable")}</p>
			)}
		</main>
	);
}

function WorkActions({ workspace }: { readonly workspace: WorkspaceId }) {
	const { t } = useMessages(messages);
	const href = useLinkHref();
	const links = useLinks();
	const pi = useWorkspace(workspace, ["makes"]);
	const canStart = pi.kind === "ready" && pi.held.data.makes.includes(SessionWorkspace.name);
	const newHref = canStart ? href(homePath(["~new", workspace], CodingApp)) : undefined;
	const { ids, ready } = useVisits();
	const holds = useHeldEach(Locate, ready ? ids.map((workspace) => ({ ...NOT_ASKED, workspace })) : [], ["located"]);
	const loading = !ready || holds.some((hold) => hold.kind === "loading");
	const failed = holds.some((hold) => hold.kind === "failed");
	const sessions = holds.flatMap((hold) => {
		if (hold.kind !== "ready") return [];
		const data = hold.held.data.located;
		if (data.kind !== "ready" || data.placement !== "workspace") return [];
		const { row, path } = data;
		if (!row.present || row.kind !== SessionWorkspace.name) return [];
		const project = path.findLast((parent) => parent.kind === Project.name && parent.present);
		return [
			{
				id: row.workspace,
				name: row.name,
				project: project?.name ?? t("noProject"),
				href: links.href({ kind: "workspace", workspace: row.workspace }, { kind: "app", app: CodingApp }),
			},
		];
	});
	const [last, ...recent] = loading ? [] : sessions;
	const browse = href(homePath([], CodingApp));
	return (
		<>
			{loading ? (
				<output className={styles.loading}>{t("loading")}</output>
			) : last === undefined ? (
				<a className={styles.primary} href={browse}>
					<FolderOpenIcon />
					<span className={styles.copy}>
						<strong>{t("openProjects")}</strong>
						<small>{t("browse")}</small>
					</span>
					<ChevronRightIcon />
				</a>
			) : (
				<a className={styles.primary} href={last.href}>
					<ChatBubbleIcon />
					<span className={styles.copy}>
						<span className={styles.label}>{t("resume")}</span>
						<strong>{last.name}</strong>
						<small>
							{last.project} · {t("lastViewed")}
						</small>
					</span>
					<ChevronRightIcon />
				</a>
			)}
			<div className={styles.actions}>
				{newHref === undefined ? null : (
					<a className={styles.action} href={newHref}>
						<AddIcon />
						{t("newSession")}
					</a>
				)}
				{last === undefined && !loading ? null : (
					<a className={styles.action} href={browse}>
						<FolderOpenIcon />
						{t("allProjects")}
					</a>
				)}
			</div>
			{!loading && last === undefined && !failed ? <p className={styles.note}>{t("empty")}</p> : null}
			{failed ? <output className={styles.note}>{t("failed")}</output> : null}
			{recent.length === 0 ? null : (
				<section className={styles.recents} aria-label={t("recent")}>
					<h2>{t("recent")}</h2>
					<ul>
						{recent.slice(0, RECENT_LIMIT).map((session) => (
							<li key={session.id}>
								<a className={styles.row} href={session.href}>
									<ChatBubbleIcon />
									<span className={styles.copy}>
										<strong>{session.name}</strong>
										<small>{session.project}</small>
									</span>
									<ChevronRightIcon />
								</a>
							</li>
						))}
					</ul>
				</section>
			)}
		</>
	);
}
