# Owner AI realtime voice pilot (not enabled)

Model selected per Owner instruction: openai/gpt-realtime-2.1-mini. Waveform icon labeled คุยสด is separate from microphone speech-to-text. Desktop and PWA use same assistant component. UI shows call-style mm:ss, status and red hang-up. The authenticated same-origin route is deliberately fail-closed; checking readiness never accesses a microphone, creates ephemeral keys or calls OpenAI. Existing speech-to-text and written approval flow remain available. Current duration is 00:00 because no live call exists.

## Required before enabling
Use OpenRouter server-side authenticated wss://openrouter.ai/api/alpha/realtime?model=openai/gpt-realtime-2.1-mini (alpha; workspace access limited), no permanent key in browser, and monitor authoritative response usage. This is not the chat-completions endpoint. Direct OpenAI WebRTC is an alternate transport only, not the selected provider. Reserve credit before creating call, bound single active session per actor, limit duration and idle silence server-side, cap output and cumulative spend, finalize usage and reconcile reservation exactly-once using verified server events, including provider error/timeout and interrupted calls. Server must terminate call even if client disappears or tampers with timers. Client timers/short-lived connection token are not a provider billing cap. Planned initial pilot: 60-second hard limit, 15-second inactivity limit, no auto-reconnect. Confirm supported provider close semantics and compute conservative maximum reserve from actual model rates before setting a dollar/credit envelope. Do not rely on the existing $10 balance as authorization for uncapped spend.

No raw business/customer records or permanent credentials in voice frontend; final user speech transcript only may populate existing text composer for explicit Owner review and submit. Voice must never approve data changes, send customer messages, or claim persistence. No model tool execution until existing permission and approval flow can be reused. Voice input audio may be sent to provider only after explicit start and availability check.

Official references:
- https://developers.openai.com/api/docs/models/openai/gpt-realtime-2.1-mini
- https://developers.openai.com/api/reference/resources/realtime/subresources/calls/methods/create/
- https://developers.openai.com/api/docs/guides/voice-server-controls?api=realtime

Status: UI/readiness endpoint, boundary utilities and static tests only. No issued sessions, credits deducted, mic access, key changes, deployment or provider calls. Real WebRTC connection and authoritative accounting pending.
Super Admin Voice profile persisted via migration 20261224164205, configured at 1.5 multiplier independently; Owner image markup has separately been updated to 3 (model unchanged). OpenRouter model reference: https://openrouter.ai/openai/gpt-realtime-2.1-mini. Configuration never enables transport.