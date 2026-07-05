from flask import Flask, request, jsonify
from flask_cors import CORS
import random
import re
from datetime import datetime
import hashlib

app = Flask(__name__)
CORS(app)

users = {}

SAMPLE_CONTENT = """Photosynthesis is the process by which green plants and some other organisms use sunlight to synthesize foods with the help of chlorophyll. It involves the conversion of carbon dioxide and water into glucose and oxygen. The process occurs in two stages: the light-dependent reactions and the Calvin cycle (light-independent reactions). 

In the light-dependent reactions, which take place in the thylakoid membranes of chloroplasts, light energy is absorbed by chlorophyll and converted into chemical energy in the form of ATP and NADPH. Water molecules are split, releasing oxygen as a byproduct.

The Calvin cycle occurs in the stroma of chloroplasts. Here, carbon dioxide is fixed into organic molecules through a series of enzyme-catalyzed reactions. The enzyme RuBisCO plays a crucial role in carbon fixation. The cycle uses ATP and NADPH from the light reactions to convert CO2 into glucose.

Factors affecting photosynthesis include light intensity, carbon dioxide concentration, temperature, and water availability. Photosynthesis is vital for life on Earth as it produces oxygen and forms the base of most food chains."""

def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

def extract_key_terms(text):
    words = re.findall(r'\b[A-Z][a-z]{3,}\b', text)
    unique = list(dict.fromkeys(words))
    filtered = [w for w in unique if w not in ['The','This','That','These','Those','They','There','Then','Than']]
    return filtered[:20]

def generate_mcq(sentence, key_terms, number, difficulty):
    words = sentence.split()
    important = [w for w in words if len(w) > 5 and w.lower() not in ['because','through','between','however','although']]

    if difficulty == 'easy' and important:
        target = random.choice(important)
        correct = re.sub(r'[.,;:]$', '', target)
        question = sentence.replace(target, '__________', 1)
        question = f'What word fits in the blank? "{question}"'
    elif difficulty == 'medium':
        question = f'Based on the text, which statement is true?'
        correct = sentence.strip()
    else:
        question = f'What can be inferred from: "{sentence}"?'
        correct = sentence.strip()

    options = [correct]
    distractors = [
        f"It involves {key_terms[0].lower() if key_terms else 'energy'} in the process.",
        f"This relates to {' '.join(words[:3])}...",
        "The process requires additional molecules.",
        "This is caused by external factors only."
    ]
    for i in range(3):
        d = distractors[i] if i < len(distractors) else f"Alternative {i+1}"
        if d not in options:
            options.append(d)
        else:
            options.append(f"Another view: {d}")

    random.shuffle(options)
    return {"number": number, "question": question, "options": options, "correctAnswer": correct, "type": "mcq"}

def generate_short(sentence, key_terms, number, difficulty):
    words = sentence.split()
    if difficulty == 'easy':
        target = next((w for w in words if len(w) > 6), words[3] if len(words) > 3 else words[0])
        answer = re.sub(r'[.,;:]$', '', target)
        question = sentence.replace(target, '__________', 1)
    elif difficulty == 'medium':
        question = f"Explain: {sentence[:80]}..."
        answer = sentence.strip()
    else:
        question = f'Why is this important: "{sentence[:60]}..."?'
        answer = f"This is significant because {sentence.lower()}"
    return {"number": number, "question": question, "answer": answer, "type": "short"}

def generate_flashcard(sentence, key_terms, number):
    words = sentence.split()
    term = key_terms[number % len(key_terms)] if key_terms else (next((w for w in words if len(w) > 5), 'Concept'))
    return {"number": number, "front": term, "back": sentence.strip(), "type": "flashcard"}

@app.route('/api/register', methods=['POST'])
def register():
    data = request.get_json()
    username = data.get('username', '').strip()
    email = data.get('email', '').strip()
    password = data.get('password', '')

    if not username or not email or not password:
        return jsonify({"error": "All fields are required"}), 400
    if username in users:
        return jsonify({"error": "Username already exists"}), 409

    users[username] = {
        "email": email,
        "password": hash_password(password),
        "created_at": datetime.now().isoformat()
    }
    return jsonify({"message": "Registration successful", "username": username}), 201

@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json()
    username = data.get('username', '').strip()
    password = data.get('password', '')

    if username not in users:
        return jsonify({"error": "User not found"}), 404
    if users[username]["password"] != hash_password(password):
        return jsonify({"error": "Invalid password"}), 401

    return jsonify({
        "message": "Login successful",
        "username": username,
        "email": users[username]["email"],
        "token": hashlib.sha256(f"{username}{datetime.now()}".encode()).hexdigest()[:16]
    }), 200

@app.route('/api/generate', methods=['POST'])
def generate_quiz():
    data = request.get_json()
    content = data.get('content', '').strip()
    mode = data.get('mode', 'mcq')
    count = min(int(data.get('count', 5)), 20)
    difficulty = data.get('difficulty', 'medium')

    if not content:
        return jsonify({"error": "No content provided"}), 400

    sentences = [s.strip() for s in re.split(r'[.!?]+', content) if len(s.strip()) > 20]
    key_terms = extract_key_terms(content)

    questions = []
    used = set()

    for i in range(count):
        if not sentences:
            break
        idx = random.randint(0, len(sentences)-1)
        if idx in used:
            continue
        used.add(idx)
        sent = sentences[idx]

        if mode == 'mcq':
            questions.append(generate_mcq(sent, key_terms, i+1, difficulty))
        elif mode == 'short':
            questions.append(generate_short(sent, key_terms, i+1, difficulty))
        else:
            questions.append(generate_flashcard(sent, key_terms, i+1))

    return jsonify({
        "mode": mode,
        "difficulty": difficulty,
        "generatedAt": datetime.now().isoformat(),
        "questions": questions
    })

@app.route('/api/sample', methods=['GET'])
def get_sample():
    return jsonify({"content": SAMPLE_CONTENT})

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({"status": "ok", "timestamp": datetime.now().isoformat()})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
