package com.agence.voyage.event;
/** Pack retiré ou remis en ligne par l'administration : l'agent qui l'a créé est prévenu. */
public record BundleModerationChangedEvent(String eventId,Long bundleId,Long agentId,String title,boolean active,String reason) {}
