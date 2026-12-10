import { apiDelete, apiGet, apiPost } from "./client";

export async function getFlashcards(options) {
    return apiGet("/flashcards", options);
}

export async function saveFlashcard(documentId, question, answer, options) {
    return apiPost("/flashcards", {
        document_id: documentId,
        question,
        answer ,            
    }, options);
}

export function deleteFlashcard(flashcardId, options) {
    return apiDelete(`/flashcards/${encodeURIComponent(flashcardId)}`, options);
}
