# n8n-nodes-gmicloud

This package connects n8n to [GMI Cloud](https://www.gmicloud.ai/). You can list models, run chat completions, connect GMI Cloud to AI Agent and chain nodes, and run image and video jobs.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/n8n-community-license/) workflow automation platform.

This project is independent and is not published by GMI Cloud.

- [Installation](#installation)
- [Credentials](#credentials)
- [GMI Cloud node](#gmi-cloud-node)
- [GMI Cloud Media](#gmi-cloud-media)
- [GMI Cloud Chat Model](#gmi-cloud-chat-model)
- [Compatibility](#compatibility)
- [Usage](#usage)
- [Development](#development)
- [Resources](#resources)
- [Version history](#version-history)
- [License](#license)

## Installation

### Install from npm

The [npm release](https://www.npmjs.com/package/n8n-nodes-gmicloud) **0.1.1** includes **GMI Cloud** and **GMI Cloud Chat Model**. For **GMI Cloud Media**, [build from source](#build-from-source) or use a release that includes it.

On self-hosted n8n, sign in as an instance owner or admin:

1. Open **Instance settings → Community nodes**.
2. Select **Install**.
3. Enter `n8n-nodes-gmicloud`.
4. Review the community node risks, acknowledge them, and select **Install**.

A local build can share the version number of an npm release. To check the latest release, run `npm view n8n-nodes-gmicloud version n8n.nodes` and look for `GmiCloudMedia.node.js` if you need media jobs.

### Build from source

To install all three nodes from `main`, run these commands as the user that runs n8n on your self-hosted instance:

```bash
# From the root of the repository
npm ci
npm run build

# Use your n8n user folder if it differs from ~/.n8n
mkdir -p ~/.n8n/nodes
archive=$(npm pack --silent --pack-destination ~/.n8n/nodes)
cd ~/.n8n/nodes
npm install "./$archive"
```

Keep the `.tgz` file for reinstalls. Restart n8n and search for **GMI Cloud** in the node panel.

If n8n runs in a container, build the archive on the host and copy it into the container's `~/.n8n/nodes` directory. Run [the install step](https://docs.n8n.io/integrations/community-nodes/installation-and-management/manual-installation) there using the archive filename, then restart n8n.

## Credentials

Create a **GMI Cloud API** credential:

1. Sign in at [console.gmicloud.ai](https://console.gmicloud.ai) and create an API key.
2. In n8n, add a **GMI Cloud API** credential.
3. Paste the API key.
4. Leave **Base URL** as `https://api.gmi-serving.com/v1` unless you have a dedicated endpoint.
5. Save. n8n tests the credential with `GET /v1/models`.

The key is stored encrypted by n8n and sent as a Bearer token. Do not commit it to git.

## GMI Cloud node

A regular n8n node with two operations:

| Operation | What it does |
| --- | --- |
| **Chat Completion** | Sends a prompt (and an optional system message) to a GMI Cloud model and returns the completion. The node also exposes a convenient `text` field. |
| **List Models** | Calls `GET /v1/models` and returns the model IDs available to your key. |

The model dropdown is loaded from the live catalog. You can also set a model ID with an expression.

Chat Completion options: temperature, maximum tokens, and top P.

## GMI Cloud Media

If you installed `0.1.1` from npm, [build from source](#build-from-source) to use this node.

Generate images or videos with GMI Cloud's [request queue API](https://docs.gmicloud.ai/inference-engine/api-reference/video-api-reference). The node uses your existing **GMI Cloud API** credential and connects to `console.gmicloud.ai`. The credential's **Base URL** field configures chat and model listing.

| Operation | What it does |
| --- | --- |
| **Submit Job** | Sends a model ID and a JSON payload to start a generation job. Save the returned `request_id` for subsequent lookups. |
| **Get Job** | Reads an existing request by ID and returns the GMI response, including `status` and any artifacts in `outcome`. |

For example, choose **Submit Job** with model ID `gemini-3.1-flash-image-preview` and enter this **Payload**:

```json
{
  "prompt": "A green enamel mug on a light gray studio backdrop",
  "image_size": "512",
  "aspect_ratio": "1:1"
}
```

Add a **Wait** node, then use **Get Job** with `{{ $json.request_id }}` as **Request ID**. Use an **If** node to fetch the output on `success`, handle `failed` or `cancelled`, and wait before checking again while the job is pending. Set a maximum number of checks. Leave **Retry On Fail** off for **Submit Job** since a repeated submission can create a second billable job.

For model-specific payloads and output fields, see the [Gemini image example](https://docs.gmicloud.ai/model-quickstarts/image/gemini-3-1-flash-image-preview) or the [Kling image-to-video example](https://docs.gmicloud.ai/model-quickstarts/video/kling-3-0-turbo-i2v).

## GMI Cloud Chat Model

A LangChain-compatible language-model sub-node. Connect it to **AI Agent**, **Basic LLM Chain**, or any other node that takes a Model input.

It uses n8n's official `supplyModel` helper (`@n8n/ai-node-sdk`) with GMI's OpenAI-compatible endpoint, so tool calling and streaming follow n8n's standard chat-model path. The model list is loaded dynamically from `/v1/models`.


## Screenshots

Captured on 26 Nov 2026 (Asia/Calcutta) against a local n8n 2.49.7 instance with this package loaded. The live e2e run listed 71 models and completed a 1-token `pong` reply.

![GMI Cloud workflow in the n8n editor](docs/screenshots/n8n-editor.png)

![Node panel search for GMI Cloud and GMI Cloud Chat Model](docs/screenshots/n8n-node-panel-gmi-cloud.png)

![Successful workflow execution of List Models and Chat Completion](docs/screenshots/n8n-executions.png)

## Compatibility

- Tested against current n8n 2.x (community node API version 1, AI node SDK version 1).
- Direct npm installs and local builds require self-hosted n8n. On n8n Cloud, only [verified community nodes](https://docs.n8n.io/integrations/community-nodes/installation-and-management) are available.

## Usage

**List models, then ask a cheap model a short question**

1. Add a **GMI Cloud** node.
2. Select **List Models** to confirm your key can see the catalog.
3. Add another **GMI Cloud** node, select **Chat Completion**, pick a low-cost model such as `google/gemini-3.5-flash-lite`, and enter a short prompt. Some reasoning models spend `max_tokens` on hidden thinking and can return empty `text` unless you raise the limit.

**Use GMI Cloud with an AI Agent**

1. Add an **AI Agent** node.
2. Attach **GMI Cloud Chat Model** to the agent's Model input.
3. Choose a model from the dropdown and, if you want, lower temperature for more deterministic answers.

Keep `Maximum Tokens` small while you are testing so runs stay cheap.

## Development

```bash
npm install
npm run lint
npm test
npm run build
npm run dev   # starts n8n with this package loaded
```

End-to-end against a live GMI key (never printed):

```bash
export GMI_API_KEY=...
npm run test:e2e
```

## Resources

- [GMI Cloud](https://www.gmicloud.ai/)
- [GMI Cloud LLM API reference](https://docs.gmicloud.ai/inference-engine/api-reference/llm-api-reference)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/)
- [Creating nodes](https://docs.n8n.io/integrations/creating-nodes/overview/)

## Version history

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT. See [LICENSE](LICENSE).
