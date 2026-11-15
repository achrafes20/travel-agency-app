package com.agence.voyage.dto;

import jakarta.validation.constraints.NotNull;
import java.util.Map;

public record SettingBulkUpdateRequest(
        @NotNull(message = "Les paramètres ne peuvent pas être nuls")
        Map<String, String> settings
) {
}

