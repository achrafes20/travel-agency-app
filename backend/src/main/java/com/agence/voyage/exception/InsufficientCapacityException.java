package com.agence.voyage.exception;

import org.springframework.http.HttpStatus;

/**
 * Exception levée lorsqu'une capacité demandée (chambres d'hôtel ou disponibilités)
 * est insuffisante pour couvrir le besoin. Mappe en HTTP 409 CONFLICT.
 */
public class InsufficientCapacityException extends BusinessException {

    public InsufficientCapacityException(String message) {
        super(ErrorCode.CAPACITY_EXCEEDED, HttpStatus.CONFLICT, message);
    }
}

