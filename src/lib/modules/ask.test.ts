import { describe, expect, it } from 'vitest';
import { answerHtml, autoModel, chatModels, chunkText, errorText } from './ask';

describe('Ask', () => {
	it("reads each service's streamed answer, line by line", () => {
		expect(chunkText('ollama', '{"message":{"role":"assistant","content":"Hej"},"done":false}')).toBe('Hej');
		expect(chunkText('anthropic', 'data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":" there"}}')).toBe(' there');
		expect(chunkText('anthropic', 'event: content_block_delta')).toBe('');
		expect(chunkText('anthropic', 'data: {"type":"message_stop"}')).toBe('');
		expect(chunkText('openai', 'data: {"choices":[{"delta":{"content":"Yes"}}]}')).toBe('Yes');
		expect(chunkText('openai', 'data: [DONE]')).toBe('');
		expect(chunkText('gemini', 'data: {"candidates":[{"content":{"parts":[{"text":"A"},{"text":"B"}]}}]}')).toBe('AB');
		expect(chunkText('gemini', 'data: not json')).toBe('');
	});
	it("says a service's own error", () => {
		expect(errorText('{"error":{"message":"invalid x-api-key"}}')).toBe('invalid x-api-key');
		expect(errorText('{"error":"model not found"}')).toBe('model not found');
		expect(errorText('<html>')).toBe('');
	});
	it('offers chat models only, and picks a fast one by itself', () => {
		expect(chatModels('openai', ['gpt-x-mini', 'dall-e-3', 'gpt-x-audio', 'o4-mini', 'text-embedding-3', 'whisper-1'])).toEqual(['gpt-x-mini', 'o4-mini']);
		expect(chatModels('gemini', ['gemini-x-flash', 'gemini-x-flash-image', 'embedding-001', 'gemini-x-pro'])).toEqual(['gemini-x-flash', 'gemini-x-pro']);
		expect(autoModel('anthropic', ['claude-opus-x', 'claude-sonnet-x', 'claude-haiku-x'])).toBe('claude-haiku-x');
		expect(autoModel('openai', ['gpt-x', 'gpt-x-mini'])).toBe('gpt-x-mini');
		expect(autoModel('gemini', ['gemini-x-pro', 'gemini-x-flash-lite', 'gemini-x-flash'])).toBe('gemini-x-flash');
		expect(autoModel('ollama', ['llama3.2:3b', 'qwen2.5:7b'])).toBe('llama3.2:3b');
		expect(autoModel('ollama', ['x/granite-abliterated:3b', 'llama-3-uncensored', 'qwen2.5:3b'])).toBe('qwen2.5:3b'); // not one made to drop its safeguards
		expect(autoModel('anthropic', [])).toBe('');
	});
	it('draws an answer as safe HTML: nothing the AI writes becomes a tag', () => {
		expect(answerHtml('Hi <script>alert(1)</script> **there**')).toBe('<p>Hi &lt;script&gt;alert(1)&lt;/script&gt; <strong>there</strong></p>');
		expect(answerHtml('# Steps\n1. One\n2. Two\n\n- a\n- `b`')).toBe('<p><strong>Steps</strong></p><ol><li>One</li><li>Two</li></ol><ul><li>a</li><li><code>b</code></li></ul>');
		expect(answerHtml('```\n<b>x</b>\n```')).toBe('<pre><code>&lt;b&gt;x&lt;/b&gt;</code></pre>');
		expect(answerHtml('[gro](https://x.dev) [bad](javascript:alert(1))')).toBe('<p><a href="https://x.dev" target="_blank" rel="noopener noreferrer">gro</a> [bad](javascript:alert(1))</p>');
		expect(answerHtml('[x](https://a.dev/"onmouseover="y)')).not.toContain('"onmouseover');
		expect(answerHtml('line one\nline two')).toBe('<p>line one<br>line two</p>');
	});
});
