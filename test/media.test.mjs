import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { GmiCloudMedia } from '../nodes/GmiCloudMedia/GmiCloudMedia.node.ts';

const { description } = new GmiCloudMedia();
const operation = description.properties.find((property) => property.name === 'operation');

async function prepareRequest(action, parameters) {
	const { request, send } = operation.options.find((option) => option.value === action).routing;
	const context = {
		getNode: () => ({ name: 'GMI Cloud Media', type: 'gmiCloudMedia' }),
		getItemIndex: () => 2,
		getNodeParameter: (name) => parameters[name],
	};
	let options = { ...description.requestDefaults, ...request };
	for (const preSend of send.preSend) {
		options = await preSend.call(context, options);
	}
	return options;
}

describe('GMI Cloud Media', () => {
	it('defaults to looking up a job with the existing GMI credential', () => {
		assert.equal(operation.default, 'getJob');
		assert.deepEqual(description.credentials, [{ name: 'gmiCloudApi', required: true }]);
		assert.equal(
			description.requestDefaults.baseURL,
			'https://console.gmicloud.ai/api/v1/ie/requestqueue/apikey',
		);
		assert.equal(description.requestDefaults.disableFollowRedirect, true);
	});

	it('submits a model and nested JSON payload without changing provider fields', async () => {
		const payload = {
			prompt: 'Animate the product photo',
			first_frame: 'https://example.com/frame.png',
			duration: '3',
			camera: { pan: 0 },
		};
		const request = await prepareRequest('submitJob', {
			model: ' kling-3.0-turbo-i2v ',
			payload: JSON.stringify(payload),
		});
		assert.equal(request.method, 'POST');
		assert.equal(request.url, '/requests');
		assert.equal(request.json, true);
		assert.deepEqual(request.body, { model: 'kling-3.0-turbo-i2v', payload });
	});

	it('accepts an object-valued expression as the payload', async () => {
		const payload = { contents: [{ parts: [{ text: 'A product photo' }] }] };
		const request = await prepareRequest('submitJob', {
			model: 'gemini-3.1-flash-image-preview',
			payload,
		});
		assert.deepEqual(request.body.payload, payload);
	});

	it('rejects missing models or payloads that are not JSON objects before submitting', async () => {
		await assert.rejects(prepareRequest('submitJob', { model: ' ', payload: '{}' }), /Model ID/);
		for (const payload of ['{', 'null', '[]', '"text"', '42', null, [1, 2], true]) {
			await assert.rejects(
				prepareRequest('submitJob', { model: 'test-model', payload }),
				/Payload must be a valid JSON object/,
			);
		}
	});

	it('reads a job using a single request ID path segment with no request body', async () => {
		const requestId = '5a7a5466-7948-47d8-8578-cff4b9581feb';
		const request = await prepareRequest('getJob', { requestId: ` ${requestId} ` });
		assert.equal(request.method, 'GET');
		assert.equal(request.url, `/requests/${requestId}`);
		assert.equal(request.body, undefined);
	});

	it('rejects IDs that contain URL syntax or are empty', async () => {
		for (const requestId of [
			'',
			'..',
			'job/other',
			'job?x=1',
			'job#part',
			'%2e%2e',
			'//example.com',
		]) {
			await assert.rejects(prepareRequest('getJob', { requestId }), /valid GMI Cloud request ID/);
		}
	});
});
