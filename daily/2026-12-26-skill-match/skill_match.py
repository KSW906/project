"""TF-IDF와 코사인 유사도로 이력서와 채용공고의 적합도를 계산한다 (표준 라이브러리만 사용)."""
import math
import re
from collections import Counter


def tokenize(text):
    return re.findall(r"[a-z0-9+#]+|[가-힣]+", text.lower())


def tfidf_vectors(docs):
    counts = [Counter(tokenize(d)) for d in docs]
    df = Counter(word for c in counts for word in c)
    n = len(docs)
    # 흔한 단어일수록 가중치가 작아진다. +1은 0으로 나누는 것과 가중치 0을 막는다.
    idf = {w: math.log((1 + n) / (1 + k)) + 1 for w, k in df.items()}
    return [{w: tf * idf[w] for w, tf in c.items()} for c in counts]


def cosine(a, b):
    dot = sum(v * b.get(w, 0) for w, v in a.items())
    norm = math.hypot(*a.values()) * math.hypot(*b.values())
    return dot / norm if norm else 0.0


def rank_jobs(resume, jobs):
    """(공고 이름, 점수, 이력서에 없는 단어) 목록을 점수가 높은 순으로 돌려준다."""
    resume_vec, *job_vecs = tfidf_vectors([resume, *jobs.values()])
    rows = [
        (name, cosine(resume_vec, vec), sorted(set(vec) - set(resume_vec)))
        for name, vec in zip(jobs, job_vecs)
    ]
    return sorted(rows, key=lambda r: r[1], reverse=True)


if __name__ == "__main__":
    resume = "Python 머신러닝 pandas SQL 데이터 분석"
    jobs = {
        "데이터 분석가": "SQL Python 데이터 분석 Tableau",
        "ML 엔지니어": "Python 머신러닝 PyTorch Docker",
        "프론트엔드": "JavaScript React CSS",
    }
    ranked = rank_jobs(resume, jobs)
    assert ranked[0][0] == "데이터 분석가" and ranked[-1][1] == 0
    assert cosine({}, {"a": 1}) == 0
    for name, score, missing in ranked:
        print(f"{name}: {score:.2f} | 부족한 역량: {', '.join(missing)}")
