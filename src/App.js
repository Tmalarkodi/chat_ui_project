import { useState, useEffect } from "react";
import "./App.css";

export default function App() {
  // Load chats from localStorage
  const [chatList, setChatList] = useState(() => {
    const saved = localStorage.getItem("chatList");
    return saved
      ? JSON.parse(saved)
      : [{ id: 1, title: "New Chat", messages: [] }];
  });

  const [activeChatId, setActiveChatId] = useState(chatList[0].id);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);

  const activeChat = chatList.find(c => c.id === activeChatId);

  // Save chats to localStorage
  useEffect(() => {
    localStorage.setItem("chatList", JSON.stringify(chatList));
  }, [chatList]);

  // Send message
  const sendMessage = async () => {
    if (!input.trim()) return;

    const userText = input;
    setInput("");
    setLoading(true);

    // Add user message + typing
    setChatList(prev =>
      prev.map(chat =>
        chat.id === activeChatId
          ? {
              ...chat,
              title:
                chat.messages.length === 0
                  ? userText.slice(0, 25)
                  : chat.title,
              messages: [
                ...chat.messages,
                { role: "user", text: userText },
                { role: "bot", text: "Typing..." }
              ]
            }
          : chat
      )
    );

    try {
      const res = await fetch("http://localhost:5000/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userText })
      });

      const data = await res.json();

      // Replace typing
      setChatList(prev =>
        prev.map(chat =>
          chat.id === activeChatId
            ? {
                ...chat,
                messages: chat.messages.map((m, i, arr) =>
                  i === arr.length - 1 && m.role === "bot"
                    ? { role: "bot", text: data.reply }
                    : m
                )
              }
            : chat
        )
      );
    } catch (err) {
      setChatList(prev =>
        prev.map(chat =>
          chat.id === activeChatId
            ? {
                ...chat,
                messages: chat.messages.map((m, i, arr) =>
                  i === arr.length - 1
                    ? { role: "bot", text: "❌ Backend error" }
                    : m
                )
              }
            : chat
        )
      );
    }

    setLoading(false);
  };

  // New chat
  const newChat = () => {
    const id = Date.now();
    setChatList(prev => [...prev, { id, title: "New Chat", messages: [] }]);
    setActiveChatId(id);
  };

  // Mic input
  const startMic = () => {
    if (!("webkitSpeechRecognition" in window)) {
      alert("Speech recognition not supported");
      return;
    }

    const recognition = new window.webkitSpeechRecognition();
    recognition.lang = "auto";
    recognition.start();
    setListening(true);

    recognition.onresult = e => {
      setInput(e.results[0][0].transcript);
      setListening(false);
    };

    recognition.onerror = () => setListening(false);
  };

  return (
    <div className="app">
      {/* Sidebar */}
      <div className="sidebar">
        <button className="new-chat" onClick={newChat}>
          + New Chat
        </button>

        {chatList.map(chat => (
          <div
            key={chat.id}
            className={`chat-title ${
              chat.id === activeChatId ? "active" : ""
            }`}
            onClick={() => setActiveChatId(chat.id)}
          >
            {chat.title}
          </div>
        ))}
      </div>

      {/* Chat Area */}
      <div className="chat-area">
        <div className="messages">
          {activeChat.messages.map((msg, i) => (
            <div key={i} className={`message ${msg.role}`}>
              {msg.text}
            </div>
          ))}
        </div>

        <form
          className="input-box"
          onSubmit={e => {
            e.preventDefault();
            sendMessage();
          }}
        >
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Message ChatGPT..."
          />

          <button
            type="button"
            className={`send-btn ${listening ? "listening" : ""}`}
            onClick={startMic}
          >
            🎤
          </button>

          <button type="submit" className="send-btn">
            {loading ? "Sending..." : "Send"}
          </button>
        </form>
      </div>
    </div>
  );
}
