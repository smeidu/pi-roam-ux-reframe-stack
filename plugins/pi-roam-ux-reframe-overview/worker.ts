import { bool, defineFacet, obj } from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	getThingWith,
	HarnessPlugins,
	thingTools,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { Board, BoardId, Reply } from "./contract.ts";
import { digestWorker } from "./digest-worker.ts";
export default defineFacet((host, self) => {
	self.contribute(HarnessPlugins, [digestWorker(host)]);
	thingTools(self, Board, {
		description: "UX-reframe · Overview: reply to a person’s explicit ticket request in this session.",
		tools: () => [
			defineTool({
				name: "reply",
				description:
					"Only when explicitly requested: send one question or draft back to the shared board using the supplied IDs. Do not include private session details, credentials or other sensitive material. Does not close the task.",
				parameters: obj({ board: BoardId, reply: Reply }),
				structuredOutputSchema: obj({ sent: bool() }),
				execute: async ({ board, reply }, _api, context) => {
					await chord(async (ctx) => {
						const target = await getThingWith(Board, board, "respond", ctx);
						await target.reply(reply, ctx);
					}, context);
					return answered({ sent: true });
				},
			}),
		],
	});
});
