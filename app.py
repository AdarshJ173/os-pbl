from flask import Flask, request, jsonify, render_template

app = Flask(__name__)

def fcfs(requests, head, size, direction):
    sequence = [head] + requests
    total_seek = sum(abs(sequence[i] - sequence[i-1]) for i in range(1, len(sequence)))
    return {"sequence": sequence, "total_seek": total_seek}

def sstf(requests, head, size, direction):
    sequence = [head]
    reqs = list(requests)
    curr = head
    total_seek = 0
    while reqs:
        closest = min(reqs, key=lambda x: abs(x - curr))
        total_seek += abs(closest - curr)
        sequence.append(closest)
        curr = closest
        reqs.remove(closest)
    return {"sequence": sequence, "total_seek": total_seek}

def scan(requests, head, size, direction):
    sequence = [head]
    total_seek = 0
    reqs = sorted(requests)
    left = [r for r in reqs if r < head]
    right = [r for r in reqs if r >= head]
    
    if direction == "left":
        for r in reversed(left):
            sequence.append(r)
        if left:
            sequence.append(0)
            total_seek += abs(head - 0)
            if right:
                total_seek += abs(0 - right[-1])
        for r in right:
            sequence.append(r)
    else: # right
        for r in right:
            sequence.append(r)
        if right:
            sequence.append(size - 1)
            total_seek += abs(head - (size - 1))
            if left:
                total_seek += abs((size - 1) - left[0])
        for r in reversed(left):
            sequence.append(r)
            
    # recalculate total seek correctly from sequence (to be safe and consistent)
    total_seek = sum(abs(sequence[i] - sequence[i-1]) for i in range(1, len(sequence)))
    return {"sequence": sequence, "total_seek": total_seek}

def cscan(requests, head, size, direction):
    sequence = [head]
    reqs = sorted(requests)
    left = [r for r in reqs if r < head]
    right = [r for r in reqs if r >= head]
    
    if direction == "left":
        for r in reversed(left):
            sequence.append(r)
        if left or right:
            sequence.append(0)
        if right:
            sequence.append(size - 1)
            for r in reversed(right):
                sequence.append(r)
    else: # right
        for r in right:
            sequence.append(r)
        if right or left:
            sequence.append(size - 1)
        if left:
            sequence.append(0)
            for r in left:
                sequence.append(r)
                
    total_seek = sum(abs(sequence[i] - sequence[i-1]) for i in range(1, len(sequence)))
    return {"sequence": sequence, "total_seek": total_seek}

def look(requests, head, size, direction):
    sequence = [head]
    reqs = sorted(requests)
    left = [r for r in reqs if r < head]
    right = [r for r in reqs if r >= head]
    
    if direction == "left":
        for r in reversed(left):
            sequence.append(r)
        for r in right:
            sequence.append(r)
    else: # right
        for r in right:
            sequence.append(r)
        for r in reversed(left):
            sequence.append(r)
            
    total_seek = sum(abs(sequence[i] - sequence[i-1]) for i in range(1, len(sequence)))
    return {"sequence": sequence, "total_seek": total_seek}

def clook(requests, head, size, direction):
    sequence = [head]
    reqs = sorted(requests)
    left = [r for r in reqs if r < head]
    right = [r for r in reqs if r >= head]
    
    if direction == "left":
        for r in reversed(left):
            sequence.append(r)
        for r in reversed(right):
            sequence.append(r)
    else: # right
        for r in right:
            sequence.append(r)
        for r in left:
            sequence.append(r)
            
    total_seek = sum(abs(sequence[i] - sequence[i-1]) for i in range(1, len(sequence)))
    return {"sequence": sequence, "total_seek": total_seek}

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/simulate", methods=["POST"])
def simulate():
    data = request.json
    try:
        raw_requests = data.get("requests", "")
        # Parse requests treating commas, spaces as delimiters
        import re
        reqs = [int(x) for x in re.findall(r'\d+', raw_requests)]
        head = int(data.get("head", 50))
        size = int(data.get("size", 200)) # disk size from 0 to size-1
        direction = data.get("direction", "right").lower()
        if direction not in ["left", "right"]:
            direction = "right"
            
        # Clean requests
        reqs = [r for r in reqs if 0 <= r < size]

        results = {
            "FCFS": fcfs(reqs, head, size, direction),
            "SSTF": sstf(reqs, head, size, direction),
            "SCAN": scan(reqs, head, size, direction),
            "C-SCAN": cscan(reqs, head, size, direction),
            "LOOK": look(reqs, head, size, direction),
            "C-LOOK": clook(reqs, head, size, direction)
        }
        
        return jsonify({"status": "success", "results": results})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 400

if __name__ == "__main__":
    app.run(debug=True, port=5000)
