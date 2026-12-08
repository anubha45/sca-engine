'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

function renderInlineMarkdown(text) {
  const parts = [];
  const regex = /\*\*(.+?)\*\*/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    parts.push(<strong key={`${match.index}-${match[1]}`}>{match[1]}</strong>);
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

function renderMarkdownContent(content) {
  if (!content) {
    return null;
  }

  const blocks = [];
  const lines = content.split('\n');

  lines.forEach((line, index) => {
    const trimmed = line.trim();

    if (!trimmed) {
      return;
    }

    if (/^###\s/.test(trimmed)) {
      blocks.push(
        <h3 key={`h3-${index}`}>{renderInlineMarkdown(trimmed.replace(/^###\s/, ''))}</h3>
      );
      return;
    }

    if (/^##\s/.test(trimmed)) {
      blocks.push(
        <h2 key={`h2-${index}`}>{renderInlineMarkdown(trimmed.replace(/^##\s/, ''))}</h2>
      );
      return;
    }

    if (/^#\s/.test(trimmed)) {
      blocks.push(
        <h1 key={`h1-${index}`}>{renderInlineMarkdown(trimmed.replace(/^#\s/, ''))}</h1>
      );
      return;
    }

    if (/^[-*]\s/.test(trimmed)) {
      blocks.push(
        <li key={`li-${index}`}>{renderInlineMarkdown(trimmed.replace(/^[-*]\s/, ''))}</li>
      );
      return;
    }

    blocks.push(<p key={`p-${index}`}>{renderInlineMarkdown(trimmed)}</p>);
  });

  return <div className="markdown-body">{blocks}</div>;
}

function extractAggregatedSections(content) {
  const normalized = (content || '').trim();

  if (!normalized) {
    return { evaluation: '', combined: '' };
  }

  const evaluationMatch = normalized.match(
    /##\s*Evaluation\s*([\s\S]*?)(?=##\s*(?:Final\s+Response|Combined(?:\s+Answer)?)\s*|$)/i,
  );
  const combinedMatch = normalized.match(
    /##\s*(?:Final\s+Response|Combined(?:\s+Answer)?)\s*([\s\S]*)$/i,
  );

  return {
    evaluation: evaluationMatch?.[1]?.trim() || normalized,
    combined: combinedMatch?.[1]?.trim() || normalized,
  };
}

export default function Home() {
  const [question, setQuestion] = useState('');
  const [responses, setResponses] = useState([]);
  const [finalAnswer, setFinalAnswer] = useState('');
  const [aggregatedSections, setAggregatedSections] = useState({
    evaluation: '',
    combined: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isAggregating, setIsAggregating] = useState(false);
  const [showAggregator, setShowAggregator] = useState(false);
  const [error, setError] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!question.trim()) {
      setError('Please enter a question to compare the models.');
      return;
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    setIsLoading(true);
    setResponses([]);
    setFinalAnswer('');
    setAggregatedSections({ evaluation: '', combined: '' });
    setError('');
    setShowAggregator(false);
    setIsAggregating(false);

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: question }),
      });

      const data = await response.json();
      setResponses(data.modelResults || []);
      setIsLoading(false);
      setIsAggregating(true);

      timerRef.current = setTimeout(() => {
        const answer = data.finalAnswer || 'No aggregated answer available.';
        setFinalAnswer(answer);
        setAggregatedSections(extractAggregatedSections(answer));
        setIsAggregating(false);
        setShowAggregator(true);
      }, 3000);
    } catch {
      setError('Something went wrong while generating responses.');
      setIsLoading(false);
    }
  };

  return (
    <main className="shell">
      <div className="page-frame">
        <header className="topbar">
          <Link className="brand" href="/" aria-label="Mosaic home">
            <span className="brand-mark" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </span>
            <span className="brand-name">
              mosaic<span>.</span>
            </span>
          </Link>
          <p className="topbar-note">THREE PERSPECTIVES, ONE CLEARER ANSWER</p>
        </header>

        <section className="hero-card">
          <div className="hero-text">
            <p className="eyebrow">
              <span className="eyebrow-dot" />
              A little more perspective
            </p>
            <h1>
              Big questions,
              <br />
              <span className="headline-accent">better perspectives.</span>
            </h1>
            <p className="hero-description">
              One thoughtful question. Three independent points of view. A
              clearer answer to take with you.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="input-group">
            <label htmlFor="question" className="prompt-label">
              What would you like to explore?
            </label>
            <textarea
              id="question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Ask anything you're curious about..."
              rows={3}
            />
            <div className="form-footer">
              <p className="prompt-hint">
                Good questions can start anywhere.
              </p>
              <button type="submit" disabled={isLoading}>
                {isLoading ? 'Gathering thoughts' : 'Compare perspectives'}
                <span className="button-arrow" aria-hidden="true">
                  →
                </span>
              </button>
            </div>
          </form>

          {error ? <p className="error-message">{error}</p> : null}

          {isLoading || responses.length > 0 ? (
            <>
              <div className="results-heading">
                <h2>The perspectives</h2>
                <p>Independent answers, side by side</p>
              </div>
              <div className="results-grid">
                {isLoading ? (
                  <div className="result-card loading-card">
                    <span className="model-chip">On it</span>
                    <p>Gathering a few thoughtful perspectives...</p>
                  </div>
                ) : null}

                {responses.map((item) => (
                  <article key={item.name} className="result-card">
                    <div className="model-chip">{item.name}</div>
                    {renderMarkdownContent(item.output)}
                  </article>
                ))}
              </div>
            </>
          ) : null}

          {isAggregating || showAggregator ? (
            <section className="aggregator-card" aria-live="polite">
              <div className="aggregator-header">
                <div>
                  <h2 className="section-title">A clearer answer</h2>
                  <p className="aggregator-description">
                    The useful bits, thoughtfully brought together.
                  </p>
                </div>
                <span className="answer-badge">
                  {isAggregating ? 'Thinking it through' : 'Made for you'}
                </span>
              </div>
              {isAggregating ? (
                <p>Bringing the perspectives together...</p>
              ) : (
                <div className="aggregator-grid">
                  <div className="aggregator-box">
                    <h3 className="subsection-title">Evaluation</h3>
                    {renderMarkdownContent(
                      aggregatedSections.evaluation || finalAnswer,
                    )}
                  </div>
                  <div className="aggregator-box final-box">
                    <h3 className="subsection-title">Combined answer</h3>
                    {renderMarkdownContent(
                      aggregatedSections.combined || finalAnswer,
                    )}
                  </div>
                </div>
              )}
            </section>
          ) : null}
        </section>
      </div>
    </main>
  );
}
