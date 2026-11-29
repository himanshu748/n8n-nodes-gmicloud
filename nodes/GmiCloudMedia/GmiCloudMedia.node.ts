import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { jsonParse, NodeConnectionTypes, NodeOperationError, toPathSegment } from 'n8n-workflow';

async function prepareSubmitJob(
	this: IExecuteSingleFunctions,
	request: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const model = this.getNodeParameter('model');
	const itemIndex = this.getItemIndex();
	if (typeof model !== 'string' || !model.trim()) {
		throw new NodeOperationError(this.getNode(), 'Model ID is required', { itemIndex });
	}

	const value = this.getNodeParameter('payload');
	const payload =
		typeof value === 'string' ? jsonParse<unknown>(value, { fallbackValue: null }) : value;
	if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
		throw new NodeOperationError(this.getNode(), 'Payload must be a valid JSON object', {
			itemIndex,
		});
	}

	return { ...request, body: { model: model.trim(), payload: payload as IDataObject } };
}

async function prepareGetJob(
	this: IExecuteSingleFunctions,
	request: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const value = this.getNodeParameter('requestId');
	const requestId = typeof value === 'string' ? value.trim() : '';
	if (!/^[A-Za-z0-9_-]+$/.test(requestId)) {
		throw new NodeOperationError(this.getNode(), 'Enter a valid GMI Cloud request ID', {
			itemIndex: this.getItemIndex(),
		});
	}
	return { ...request, url: `/requests/${toPathSegment(requestId)}` };
}

export class GmiCloudMedia implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'GMI Cloud Media',
		name: 'gmiCloudMedia',
		icon: { light: 'file:../../icons/gmicloud.svg', dark: 'file:../../icons/gmicloud.dark.svg' },
		group: ['transform'],
		version: [1],
		subtitle: '={{$parameter["operation"] === "submitJob" ? "Submit Job" : "Get Job"}}',
		description: 'Submit and retrieve image and video jobs on GMI Cloud',
		defaults: { name: 'GMI Cloud Media' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials: [{ name: 'gmiCloudApi', required: true }],
		requestDefaults: {
			baseURL: 'https://console.gmicloud.ai/api/v1/ie/requestqueue/apikey',
			json: true,
			disableFollowRedirect: true,
		},
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Get Job',
						value: 'getJob',
						action: 'Get a media job',
						description: 'Retrieve the current status and any results for an existing job',
						routing: {
							request: { method: 'GET' },
							send: { preSend: [prepareGetJob] },
						},
					},
					{
						name: 'Submit Job',
						value: 'submitJob',
						action: 'Submit a media job',
						description: 'Start a generation job and return its request ID',
						routing: {
							request: { method: 'POST', url: '/requests' },
							send: { preSend: [prepareSubmitJob] },
						},
					},
				],
				default: 'getJob',
			},
			{
				displayName: 'Request ID',
				name: 'requestId',
				type: 'string',
				required: true,
				default: '',
				description: 'The request_id returned by Submit Job',
				displayOptions: { show: { operation: ['getJob'] } },
			},
			{
				displayName: 'Model ID',
				name: 'model',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'kling-3.0-turbo-i2v',
				description: 'The model ID from the GMI Cloud media catalog',
				displayOptions: { show: { operation: ['submitJob'] } },
			},
			{
				displayName: 'Payload',
				name: 'payload',
				type: 'json',
				required: true,
				default: '{}',
				description: 'A JSON object containing the parameters for the selected model',
				displayOptions: { show: { operation: ['submitJob'] } },
			},
		],
	};
}
