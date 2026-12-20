# Stratosphere Realms API

Base URL: `<panel url>/api/realms`. JSON in and out. Send `Accept: application/json` on every request.

Signed in requests carry `Authorization: Bearer <session_token>`. The token works only on this API.

## Sign in

The game never sees a password. It asks for a code, the person approves it in their browser, the game picks up a token.

### `POST /auth/start`
Body (optional): `{"client_name": "Minecraft 26.4 on Sam's PC"}` (at most 64 characters).

```json
{
  "device_code": "<64 characters, keep secret, never show>",
  "user_code": "ABCD-2345",
  "verification_url": "https://panel.example.com/account/realms/link?code=ABCD-2345",
  "expires_in": 600,
  "interval": 3
}
```

Open `verification_url` in the browser and show `user_code` in game, so the person can compare them. 10 requests a minute.

### `POST /auth/token`
Body: `{"device_code": "..."}`. Ask every `interval` seconds.

| Status | Body | Meaning |
| --- | --- | --- |
| 202 | `{"status":"pending"}` | Not approved yet, ask again |
| 200 | `{"status":"approved","session_token":"strr_...","expires_at":"...","user":{...}}` | Signed in. Given out once |
| 403 | `{"status":"denied"}` | The person refused |
| 410 | `{"status":"expired"}` | Start again |

A session lasts 90 days after it was last used. It ends when the account's password changes, or under Account > Realms.

### `GET /me`
`{"username": "sam", "minecraft_username": "Sam_MC", "avatar": "https://..."}` (`minecraft_username` and `avatar` can be null).

### `POST /auth/logout`
204. The token stops working.

## Servers

### `GET /servers?filter=all|added`
- `all` (default): every server you can open in the panel (your own, and those you were added to as a user)
- `added`: those you added with "Add to Realms". This is what the Realms menu shows

```json
{
  "servers": [
    {
      "id": "7f3c1d52-9a1e-4b7c-8d2f-1c5e6a9b0d11",
      "name": "Survival SMP",
      "description": "",
      "owner": {"username": "Sam_MC", "avatar": "https://..."},
      "relationship": "owner",
      "in_realms": true,
      "status": "running",
      "sleeping": false,
      "address": "play.example.com",
      "can": {"start": true, "stop": true, "restart": true}
    }
  ]
}
```

- `relationship`: `owner` or `subuser` (a friend added you as a user of their server)
- `status`: `offline`, `starting`, `running`, `stopping`, or a reason the server cannot be used: `suspended`, `installing`, `unavailable` (maintenance, transfer, restore), `unreachable` (the node does not answer). Cached for 3 seconds
- `sleeping`: stopped by auto sleep, joining wakes it up
- `address`: `host` or `host:port`, can be null

### `GET /servers/{id}`
One server, same shape.

### `POST /servers/{id}/power`
Body: `{"signal": "start" | "stop" | "restart"}`. 204 on success. 403 not allowed, 409 the server's state does not allow it, 502 or 504 the node did not answer. 20 a minute.

### `PUT /servers/{id}/realm`, `DELETE /servers/{id}/realm`
Add to or remove from your Realms. 204. The list is yours alone.

Playing with a friend: they add you under the server's Users page on the website, then you press "Add to Realms" on it. What you may start and stop follows the permissions they gave you.

## Errors
401: sign in again. 404: no such server, or not yours. 422: bad input. 429: slow down (`Retry-After`).
Other errors look like `{"errors":[{"code":"...","status":"...","detail":"..."}]}`.
Signed in requests: 240 a minute per account.
