import { useEffect, useRef, useState, useCallback } from "react"
import { MessageCircle, Send, X } from "lucide-react"
import io from "socket.io-client"
import { API_BASE_URL } from "@food/api/config"

const TOKEN_KEYS = {
  user: ["user_accessToken", "accessToken"],
  restaurant: ["restaurant_accessToken", "restaurantAccessToken"],
  driver: ["delivery_accessToken", "deliveryAccessToken"],
}

function getToken(role) {
  const keys = TOKEN_KEYS[role] || TOKEN_KEYS.user
  for (const k of keys) {
    const v = localStorage.getItem(k)
    if (v) return v
  }
  return null
}

const ACTIVE_STATUSES = new Set([
  "placed", "created", "cod_pending", "confirmed", "preparing",
  "ready_for_pickup", "picked_up",
])

const HISTORY_STATUSES = new Set([
  "delivered", "completed",
])

const ROLE_LABEL = { user: "You", restaurant: "Restaurant", driver: "Driver" }

const BUBBLE_CLASSES = {
  self: "bg-[#FF0000] text-white self-end rounded-t-2xl rounded-bl-2xl rounded-br-sm",
  other: "bg-gray-100 text-gray-800 self-start rounded-t-2xl rounded-br-2xl rounded-bl-sm",
}

function formatTime(iso) {
  if (!iso) return ""
  const d = new Date(iso)
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
}

/**
 * OrderChatPanel — real-time chat for active orders.
 *
 * Props:
 *  - orderId: string (MongoDB _id or human orderId)
 *  - orderMongoId: string (MongoDB _id — preferred for socket room)
 *  - orderStatus: string
 *  - role: "user" | "restaurant" | "driver"
 *  - senderName: string
 *  - getChatHistory: (orderId) => Promise  (from the matching API module)
 *  - onClose: () => void (optional)
 */
export default function OrderChatPanel({
  orderId,
  orderMongoId,
  orderStatus,
  role = "user",
  senderName = "",
  recipientRole: defaultRecipientRole = null,
  getChatHistory,
  onClose,
}) {
  // user can toggle between chatting with restaurant or driver
  const defaultRecipient = defaultRecipientRole || (role === "user" ? "restaurant" : "user")
  const [recipientRole, setRecipientRole] = useState(defaultRecipient)
  const [messages, setMessages] = useState([])
  const [text, setText] = useState("")
  const [connected, setConnected] = useState(false)
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState(true)
  const socketRef = useRef(null)
  const bottomRef = useRef(null)
  const isActive = ACTIVE_STATUSES.has(orderStatus)
  const isHistory = !isActive && HISTORY_STATUSES.has(orderStatus)
  const roomId = orderMongoId || orderId

  // History mode starts collapsed
  const isOpen = isHistory ? expanded : true

  // Load chat history
  useEffect(() => {
    if (!orderId || !getChatHistory) { setLoading(false); return }
    getChatHistory(orderId)
      .then((res) => {
        const msgs = res?.data?.data?.messages || res?.data?.messages || []
        setMessages(msgs)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [orderId, getChatHistory])

  // Socket connection
  useEffect(() => {
    if (!roomId || !isActive) return

    const token = getToken(role)
    if (!token) return

    let backendUrl = API_BASE_URL || ""
    try { backendUrl = new URL(backendUrl).origin } catch { backendUrl = backendUrl.replace(/\/api\/v\d+\/?$/i, "").replace(/\/+$/, "") }

    const socket = io(backendUrl, {
      path: "/socket.io/",
      transports: ["polling", "websocket"],
      reconnection: true,
      auth: { token },
    })
    socketRef.current = socket

    socket.on("connect", () => {
      setConnected(true)
      socket.emit("join-tracking", roomId)
    })

    socket.on("disconnect", () => setConnected(false))

    socket.on("chat:error", (data) => {
      console.warn("chat:error", data?.error)
    })

    socket.on("chat:message", (msg) => {
      if (String(msg.orderId) !== String(roomId) && String(msg.orderRef) !== String(orderId)) return
      setMessages((prev) => {
        // De-dupe by _id
        if (prev.some((m) => String(m._id) === String(msg._id))) return prev
        return [...prev, msg]
      })
    })

    return () => {
      socket.emit("leave-tracking", roomId)
      socket.disconnect()
      socketRef.current = null
      setConnected(false)
    }
  }, [roomId, orderId, isActive, role])

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const sendMessage = useCallback(() => {
    const trimmed = text.trim()
    if (!trimmed || !socketRef.current?.connected) return
    socketRef.current.emit("chat:send", {
      orderId: roomId,
      text: trimmed,
      senderName,
      recipientRole,
    })
    setText("")
  }, [text, roomId, senderName, recipientRole])

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  if (!isActive && !isHistory) return null

  return (
    <div className="flex flex-col bg-white rounded-2xl shadow-md border border-gray-100 overflow-hidden">
      {/* Header */}
      <div
        className={`flex items-center justify-between px-4 py-3 bg-[#FF0000] ${isHistory ? "cursor-pointer" : ""}`}
        onClick={isHistory ? () => setExpanded(e => !e) : undefined}
      >
        <div className="flex items-center gap-2 text-white">
          <MessageCircle className="w-4 h-4" />
          <span className="text-sm font-semibold">
            {isHistory ? "Chat History" : role === "user" ? "Chat (Restaurant & Driver)" : "Order Chat"}
          </span>
          {isActive && (
            <span className={`w-2 h-2 rounded-full ${connected ? "bg-green-300" : "bg-yellow-300"}`} />
          )}
        </div>
        <div className="flex items-center gap-2">
          {isHistory && (
            <span className="text-white/70 text-xs">{expanded ? "▲" : "▼"}</span>
          )}
          {onClose && (
            <button onClick={(e) => { e.stopPropagation(); onClose(); }} className="text-white/80 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {isHistory && isOpen && (
        <div className="px-4 py-2 bg-green-50 border-b border-green-100">
          <p className="text-xs text-green-700 text-center">Order completed — messages are read-only</p>
        </div>
      )}

      {/* Recipient selector — only for user role when active */}
      {role === "user" && isActive && (
        <div className="flex border-b border-gray-100 bg-gray-50">
          {["restaurant", "driver"].map((r) => (
            <button
              key={r}
              onClick={() => setRecipientRole(r)}
              className={`flex-1 py-1.5 text-xs font-semibold capitalize transition-colors ${recipientRole === r ? "text-[#FF0000] border-b-2 border-[#FF0000] bg-white" : "text-gray-400"}`}
            >
              {r}
            </button>
          ))}
        </div>
      )}

      {/* Messages */}
      {isOpen && <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 min-h-[180px] max-h-[320px]">
        {loading && (
          <p className="text-xs text-gray-400 text-center py-4">Loading messages…</p>
        )}
        {!loading && messages.length === 0 && (
          <p className="text-xs text-gray-400 text-center py-4">
            {isActive ? "No messages yet. Say hello!" : "No messages in this order."}
          </p>
        )}
        {messages.filter(msg => {
          // For user: show only messages in the selected conversation (by recipientRole)
          if (role === "user") {
            // my sent messages to this recipient, or messages from this recipient to me
            return (msg.senderRole === "user" && msg.recipientRole === recipientRole) ||
                   (msg.senderRole === recipientRole)
          }
          // restaurant/driver: show messages where they are sender or recipient
          return !msg.recipientRole || msg.recipientRole === role || msg.senderRole === role
        }).map((msg, i) => {
          const selfRole = role === "driver" ? "driver" : role
          const isMine = msg.senderRole === selfRole
          return (
            <div key={msg._id || i} className={`flex flex-col max-w-[80%] ${isMine ? "ml-auto items-end" : "mr-auto items-start"}`}>
              {!isMine && (
                <span className="text-[10px] text-gray-400 mb-0.5 px-1">
                  {ROLE_LABEL[msg.senderRole] || msg.senderRole}
                  {msg.senderName ? ` · ${msg.senderName}` : ""}
                </span>
              )}
              <div className={`px-3 py-2 text-sm ${isMine ? BUBBLE_CLASSES.self : BUBBLE_CLASSES.other}`}>
                {msg.text}
              </div>
              <span className="text-[10px] text-gray-400 mt-0.5 px-1">{formatTime(msg.createdAt)}</span>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>}

      {/* Input */}
      {isActive && (
        <div className="px-3 py-2 border-t border-gray-100 flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 500))}
            onKeyDown={handleKeyDown}
            placeholder={connected ? "Type a message…" : "Connecting…"}
            disabled={!connected}
            rows={1}
            className="flex-1 resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[#FF0000] disabled:opacity-50 max-h-20"
          />
          <button
            onClick={sendMessage}
            disabled={!connected || !text.trim()}
            className="w-9 h-9 rounded-full bg-[#FF0000] flex items-center justify-center text-white disabled:opacity-40 shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  )
}
