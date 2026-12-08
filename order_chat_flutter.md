# Order Chat — Flutter Integration Guide

Real-time in-order chat between **user ↔ restaurant** and **user ↔ driver**, active only while the order is live.

---

## Overview

| Participant | Visible chat partners | Access condition |
|---|---|---|
| User | Restaurant + Driver | Order status is active (not delivered/cancelled) |
| Restaurant | User | Order status is active |
| Driver | User | Order status is active |

---

## Active Order Statuses

Chat is only open when `orderStatus` is one of:

```
created | cod_pending | confirmed | preparing | ready_for_pickup | picked_up
```

Once the order reaches `delivered`, `cancelled_by_user`, `cancelled_by_restaurant`, `cancelled_by_admin`, or `cancelled_by_system`, the socket gate closes and no new messages can be sent (history is still readable via REST).

---

## Backend Endpoints

### GET /api/v1/food/orders/:orderId/chat

Load the last 50 messages for an order.

**Auth:** Bearer token (USER / RESTAURANT / DELIVERY_PARTNER — must be a participant)

**URL param:** `:orderId` can be either the MongoDB ObjectId (`_id`) or the human-readable order ID (e.g. `FOD-XXXXX`)

**Response:**
```json
{
  "success": true,
  "message": "Chat loaded",
  "data": {
    "messages": [
      {
        "_id": "6701abc...",
        "orderId": "6701xxx...",
        "orderRef": "FOD-GEAACA",
        "senderRole": "user",
        "senderId": "6700yyy...",
        "senderName": "Ravi",
        "text": "How long will it take?",
        "createdAt": "2026-12-08T10:22:05.000Z"
      }
    ]
  }
}
```

**senderRole values:** `"user"` | `"restaurant"` | `"driver"`

---

## Socket.IO Events

### Connection

Connect to the backend Socket.IO server with the user's Bearer token:

```dart
// flutter_socket_io or socket_io_client package
final socket = io(
  'https://your-backend.com',
  OptionBuilder()
    .setTransports(['websocket', 'polling'])
    .setAuth({'token': accessToken})
    .build(),
);
```

### Join the Order Room

After connecting, join the tracking room for the order. This is the same room used for live location tracking — no extra join event needed for chat.

```dart
socket.emit('join-tracking', orderMongoId); // use MongoDB _id
```

You can also listen for confirmation:
```dart
socket.on('tracking-room-joined', (data) {
  // data['room'] = 'tracking:<orderId>'
  // data['orderId'] = '<orderId>'
});
```

### Leave the Room

```dart
socket.emit('leave-tracking', orderMongoId);
```

### Send a Message — `chat:send`

```dart
socket.emit('chat:send', {
  'orderId': orderMongoId,  // MongoDB _id
  'text': 'Your message here',
  'senderName': 'Display Name',  // optional
});
```

**Throttle:** max 1 message per second per connection (enforced server-side; excess silently dropped).

**Max length:** 500 characters (longer text is truncated server-side).

### Receive Messages — `chat:message`

Listen on this event to receive real-time messages from all participants:

```dart
socket.on('chat:message', (data) {
  // data is a Map:
  // {
  //   '_id': '6701abc...',
  //   'orderId': '6701xxx...',
  //   'orderRef': 'FOD-XXXXX',
  //   'senderRole': 'user' | 'restaurant' | 'driver',
  //   'senderId': '6700yyy...',
  //   'senderName': 'Ravi',
  //   'text': 'Hello',
  //   'createdAt': '2026-12-08T10:22:05.000Z',
  // }
});
```

---

## Flutter Implementation Pattern

### 1. Data Model

```dart
class ChatMessage {
  final String id;
  final String senderRole; // 'user' | 'restaurant' | 'driver'
  final String senderId;
  final String senderName;
  final String text;
  final DateTime createdAt;

  bool get isFromCurrentUser => senderRole == myRole;

  factory ChatMessage.fromJson(Map<String, dynamic> json) => ChatMessage(
    id: json['_id'] ?? '',
    senderRole: json['senderRole'] ?? '',
    senderId: json['senderId'] ?? '',
    senderName: json['senderName'] ?? '',
    text: json['text'] ?? '',
    createdAt: DateTime.parse(json['createdAt']),
  );
}
```

### 2. Chat Controller / Provider

```dart
class OrderChatController extends ChangeNotifier {
  final String orderMongoId;
  final String orderId;
  final String myRole;      // 'user' | 'restaurant' | 'driver'
  final String myName;
  final Socket socket;

  List<ChatMessage> messages = [];
  bool isConnected = false;

  OrderChatController({
    required this.orderMongoId,
    required this.orderId,
    required this.myRole,
    required this.myName,
    required this.socket,
  });

  Future<void> loadHistory(String accessToken) async {
    final res = await http.get(
      Uri.parse('$baseUrl/api/v1/food/orders/$orderId/chat'),
      headers: {'Authorization': 'Bearer $accessToken'},
    );
    if (res.statusCode == 200) {
      final data = jsonDecode(res.body);
      final raw = List<Map<String, dynamic>>.from(data['data']['messages']);
      messages = raw.map(ChatMessage.fromJson).toList();
      notifyListeners();
    }
  }

  void connectSocket() {
    socket.emit('join-tracking', orderMongoId);
    socket.on('chat:message', _onMessage);
    socket.on('connect', (_) { isConnected = true; notifyListeners(); });
    socket.on('disconnect', (_) { isConnected = false; notifyListeners(); });
  }

  void _onMessage(dynamic data) {
    final msg = ChatMessage.fromJson(Map<String, dynamic>.from(data));
    // De-dupe by _id
    if (messages.any((m) => m.id == msg.id)) return;
    messages.add(msg);
    notifyListeners();
  }

  void sendMessage(String text) {
    if (!isConnected || text.trim().isEmpty) return;
    socket.emit('chat:send', {
      'orderId': orderMongoId,
      'text': text.trim(),
      'senderName': myName,
    });
  }

  @override
  void dispose() {
    socket.off('chat:message', _onMessage);
    socket.emit('leave-tracking', orderMongoId);
    super.dispose();
  }
}
```

### 3. Chat UI Widget

```dart
class OrderChatPanel extends StatefulWidget {
  final OrderChatController controller;
  const OrderChatPanel({required this.controller});

  @override
  State<OrderChatPanel> createState() => _OrderChatPanelState();
}

class _OrderChatPanelState extends State<OrderChatPanel> {
  final _ctrl = TextEditingController();
  final _scrollCtrl = ScrollController();

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollCtrl.hasClients) {
        _scrollCtrl.animateTo(
          _scrollCtrl.position.maxScrollExtent,
          duration: const Duration(milliseconds: 200),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.controller;
    return ListenableBuilder(
      listenable: c,
      builder: (ctx, _) {
        _scrollToBottom();
        return Column(children: [
          // Status bar
          Container(
            color: Colors.red,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            child: Row(children: [
              const Icon(Icons.chat_bubble_outline, color: Colors.white, size: 16),
              const SizedBox(width: 6),
              const Text('Order Chat', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
              const Spacer(),
              Container(
                width: 8, height: 8,
                decoration: BoxDecoration(
                  color: c.isConnected ? Colors.green[300] : Colors.yellow[300],
                  shape: BoxShape.circle,
                ),
              ),
            ]),
          ),

          // Messages
          Expanded(
            child: ListView.builder(
              controller: _scrollCtrl,
              padding: const EdgeInsets.all(12),
              itemCount: c.messages.length,
              itemBuilder: (_, i) {
                final msg = c.messages[i];
                final isMine = msg.senderRole == c.myRole;
                return Align(
                  alignment: isMine ? Alignment.centerRight : Alignment.centerLeft,
                  child: Container(
                    margin: const EdgeInsets.symmetric(vertical: 4),
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    constraints: BoxConstraints(maxWidth: MediaQuery.of(context).size.width * 0.75),
                    decoration: BoxDecoration(
                      color: isMine ? Colors.red : Colors.grey[200],
                      borderRadius: BorderRadius.only(
                        topLeft: const Radius.circular(16),
                        topRight: const Radius.circular(16),
                        bottomLeft: Radius.circular(isMine ? 16 : 4),
                        bottomRight: Radius.circular(isMine ? 4 : 16),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (!isMine)
                          Text(
                            _senderLabel(msg.senderRole, msg.senderName),
                            style: TextStyle(fontSize: 10, color: Colors.grey[600]),
                          ),
                        Text(
                          msg.text,
                          style: TextStyle(color: isMine ? Colors.white : Colors.black87),
                        ),
                        Text(
                          _formatTime(msg.createdAt),
                          style: TextStyle(fontSize: 10, color: isMine ? Colors.white70 : Colors.grey),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),

          // Input
          Padding(
            padding: const EdgeInsets.all(8),
            child: Row(children: [
              Expanded(
                child: TextField(
                  controller: _ctrl,
                  maxLength: 500,
                  decoration: const InputDecoration(
                    hintText: 'Type a message…',
                    border: OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(20))),
                    contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                    counterText: '',
                  ),
                  textInputAction: TextInputAction.send,
                  onSubmitted: (v) {
                    c.sendMessage(v);
                    _ctrl.clear();
                  },
                ),
              ),
              const SizedBox(width: 8),
              GestureDetector(
                onTap: () {
                  c.sendMessage(_ctrl.text);
                  _ctrl.clear();
                },
                child: Container(
                  width: 44, height: 44,
                  decoration: const BoxDecoration(color: Colors.red, shape: BoxShape.circle),
                  child: const Icon(Icons.send, color: Colors.white, size: 18),
                ),
              ),
            ]),
          ),
        ]);
      },
    );
  }

  String _senderLabel(String role, String name) {
    final roleLabel = role == 'restaurant' ? 'Restaurant' : role == 'driver' ? 'Driver' : 'Customer';
    return name.isNotEmpty ? '$roleLabel · $name' : roleLabel;
  }

  String _formatTime(DateTime dt) {
    final h = dt.hour.toString().padLeft(2, '0');
    final m = dt.minute.toString().padLeft(2, '0');
    return '$h:$m';
  }
}
```

### 4. Where to Show in User App

In the **Order Tracking / Order Detail** screen, show the chat panel as a bottom sheet or an expandable section below the restaurant/driver info.

```dart
// Example: bottom sheet on a chat button tap
showModalBottomSheet(
  context: context,
  isScrollControlled: true,
  builder: (_) => SizedBox(
    height: MediaQuery.of(context).size.height * 0.6,
    child: OrderChatPanel(controller: chatController),
  ),
);
```

---

## Token Keys by Role

| Role | localStorage key (web) | Flutter key |
|---|---|---|
| User | `user_accessToken` | Wherever USER token is stored |
| Restaurant | `restaurant_accessToken` | Wherever RESTAURANT token is stored |
| Driver | `delivery_accessToken` | Wherever DELIVERY_PARTNER token is stored |

---

## Performance Notes

- Messages auto-delete after **7 days** (MongoDB TTL index).
- Server throttles at **1 message/second per socket connection** — excess silently dropped.
- The socket room `tracking:<orderId>` is reused (already exists for live GPS tracking), so no extra room join is needed beyond `join-tracking`.
- The backend does **one DB query** per `chat:send` to validate active status and participant auth — not per broadcast. All subscribers receive via in-memory fan-out.
- Keep the socket connected only while the chat screen is visible; disconnect on dispose.

---

## Error Cases

| Scenario | Behavior |
|---|---|
| Order not active | Server ignores `chat:send` silently |
| Sender not a participant | Server ignores `chat:send` silently |
| Token invalid / expired | Socket middleware rejects with `AUTH_INVALID` — reconnect with fresh token |
| Message > 500 chars | Truncated server-side before save |
| Duplicate message received | De-dupe by `_id` on client side |
