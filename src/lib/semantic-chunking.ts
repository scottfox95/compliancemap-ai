import { split } from 'sentence-splitter';

export interface SemanticChunk {
  text: string;
  sentenceCount: number;
  tokenCount: number;
  index: number;
}

export function semanticChunk(text: string, maxChunkSize: number = 1500): SemanticChunk[] {
  // Split text into sentences using sentence-splitter
  const sentences = split(text).filter(node => node.type === 'Sentence').map(node => node.raw);
  
  const chunks: SemanticChunk[] = [];
  let currentChunk = '';
  let currentSentenceCount = 0;
  let chunkIndex = 0;
  
  for (const sentence of sentences) {
    const trimmedSentence = sentence.trim();
    if (!trimmedSentence) continue;
    
    // Check if adding this sentence would exceed the max chunk size
    if ((currentChunk + ' ' + trimmedSentence).length > maxChunkSize && currentChunk) {
      // Push current chunk
      chunks.push({
        text: currentChunk.trim(),
        sentenceCount: currentSentenceCount,
        tokenCount: estimateTokenCount(currentChunk),
        index: chunkIndex++
      });
      
      // Start new chunk
      currentChunk = trimmedSentence;
      currentSentenceCount = 1;
    } else {
      // Add sentence to current chunk
      currentChunk += (currentChunk ? ' ' : '') + trimmedSentence;
      currentSentenceCount++;
    }
  }
  
  // Add final chunk if it has content
  if (currentChunk.trim()) {
    chunks.push({
      text: currentChunk.trim(),
      sentenceCount: currentSentenceCount,
      tokenCount: estimateTokenCount(currentChunk),
      index: chunkIndex
    });
  }
  
  return chunks;
}

function estimateTokenCount(text: string): number {
  // Rough estimation: ~4 characters per token for English text
  return Math.ceil(text.length / 4);
}

export function preserveContext(chunks: SemanticChunk[], overlapSentences: number = 1): SemanticChunk[] {
  if (chunks.length <= 1 || overlapSentences <= 0) return chunks;
  
  const enhancedChunks: SemanticChunk[] = [];
  
  for (let i = 0; i < chunks.length; i++) {
    let enhancedText = chunks[i].text;
    let totalSentenceCount = chunks[i].sentenceCount;
    
    // Add context from previous chunk
    if (i > 0) {
      const prevSentences = split(chunks[i - 1].text)
        .filter(node => node.type === 'Sentence')
        .map(node => node.raw)
        .slice(-overlapSentences);
      
      if (prevSentences.length > 0) {
        enhancedText = prevSentences.join(' ').trim() + ' ' + enhancedText;
        totalSentenceCount += prevSentences.length;
      }
    }
    
    // Add context from next chunk
    if (i < chunks.length - 1) {
      const nextSentences = split(chunks[i + 1].text)
        .filter(node => node.type === 'Sentence')
        .map(node => node.raw)
        .slice(0, overlapSentences);
      
      if (nextSentences.length > 0) {
        enhancedText = enhancedText + ' ' + nextSentences.join(' ').trim();
        totalSentenceCount += nextSentences.length;
      }
    }
    
    enhancedChunks.push({
      text: enhancedText,
      sentenceCount: totalSentenceCount,
      tokenCount: estimateTokenCount(enhancedText),
      index: chunks[i].index
    });
  }
  
  return enhancedChunks;
}