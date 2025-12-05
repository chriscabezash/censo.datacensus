 // **********************************************
  // CHATBOT LOGIC
  // **********************************************
  const CHATBOT_URL = 'https://primary-lnai-production.up.railway.app/webhook/chatbot-ds';
  const chatWindow = document.getElementById('chat-window');
  const chatToggleBtn = document.getElementById('chatbot-toggle-btn');
  const chatMessages = document.getElementById('chat-messages');
  const chatInput = document.getElementById('chat-input');
  const chatSendBtn = document.getElementById('chat-send-btn');
  let isSending = false;

  // Toggle chat window visibility
  chatToggleBtn.addEventListener('click', () => {
    chatWindow.classList.toggle('open');
    if (chatWindow.classList.contains('open')) {
      chatInput.focus();
    }
  });

  // Enable/Disable send button based on input
  chatInput.addEventListener('input', () => {
    chatSendBtn.disabled = chatInput.value.trim() === '' || isSending;
  });

  // Scroll to bottom of messages
  const scrollToBottom = () => {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  };

  // Add message to chat window
  const addMessage = (text, sender) => {
    const messageDiv = document.createElement('div');
    messageDiv.classList.add('chat-message');
    messageDiv.classList.add(sender === 'user' ? 'user-message' : 'bot-message');
    messageDiv.textContent = text;
    chatMessages.appendChild(messageDiv);
    scrollToBottom();
  };

  // Show/Hide typing indicator
  let typingIndicator = null;
  const setTypingIndicator = (show) => {
    if (show && !typingIndicator) {
      typingIndicator = document.createElement('div');
      typingIndicator.classList.add('typing-indicator');
      typingIndicator.textContent = 'Escribiendo...';
      chatMessages.appendChild(typingIndicator);
      scrollToBottom();
    } else if (!show && typingIndicator) {
      chatMessages.removeChild(typingIndicator);
      typingIndicator = null;
    }
  };

  // Send message function
  const sendMessage = async () => {
    const userMessage = chatInput.value.trim();
    if (userMessage === '' || isSending) return;

    isSending = true;
    chatInput.value = '';
    chatSendBtn.disabled = true;

    // 1. Display user message
    addMessage(userMessage, 'user');
    
    // 2. Show typing indicator
    setTypingIndicator(true);

    try {
      // 3. Send message to n8n webhook
      const response = await fetch(CHATBOT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: userMessage }),
      });

      const data = await response.json();
      
      // 4. Extract and display bot response
      // Assuming the n8n webhook returns a JSON object with a 'response' field containing the bot's message
      const botResponseText = data.response || 'Hubo un error al obtener la respuesta.';

      // Hide typing indicator before showing final response
      setTypingIndicator(false);
      addMessage(botResponseText, 'bot');

    } catch (error) {
      console.error('Error al enviar mensaje al chatbot:', error);
      setTypingIndicator(false);
      addMessage('Lo siento, hubo un problema de conexión con el asistente.', 'bot');
    } finally {
      isSending = false;
      // Re-enable button if input has text (though it's currently empty)
      chatSendBtn.disabled = chatInput.value.trim() === ''; 
    }
  };

  // Attach send handler to button and Enter key
  chatSendBtn.addEventListener('click', sendMessage);
  chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !chatSendBtn.disabled) {
      e.preventDefault(); // Prevent new line in input
      sendMessage();
    }
  });
  // **********************************************