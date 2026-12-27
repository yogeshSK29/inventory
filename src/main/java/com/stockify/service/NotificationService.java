package com.stockify.service;

import com.stockify.dto.NotificationDto;
import com.stockify.entity.Notification;
import com.stockify.entity.Product;
import com.stockify.enums.NotificationType;
import com.stockify.exception.ResourceNotFoundException;
import com.stockify.repository.NotificationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;

    public NotificationService(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    @Transactional
    public void createNotification(NotificationType type, String title, String message,
                                   String relatedEntityType, Long relatedEntityId) {
        Notification notification = new Notification();
        notification.setType(type);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setRelatedEntityType(relatedEntityType);
        notification.setRelatedEntityId(relatedEntityId);
        notification.setRead(false);
        notificationRepository.save(notification);
    }

    @Transactional
    public void checkAndNotifyStockLevel(Product product) {
        if (product.isOutOfStock()) {
            createNotification(
                    NotificationType.OUT_OF_STOCK,
                    "Out of Stock: " + product.getName(),
                    product.getName() + " (SKU: " + product.getSku() + ") is now out of stock (0 remaining).",
                    "PRODUCT",
                    product.getId()
            );
        } else if (product.isLowStock()) {
            createNotification(
                    NotificationType.LOW_STOCK,
                    "Low Stock Alert: " + product.getName(),
                    product.getName() + " (SKU: " + product.getSku() + ") is low on stock ("
                            + product.getAvailableQuantity() + " left, minimum: " + product.getMinStockLevel() + ").",
                    "PRODUCT",
                    product.getId()
            );
        }
    }

    public List<NotificationDto> getRecentNotifications() {
        return notificationRepository.findTop50ByOrderByCreatedAtDesc()
                .stream()
                .map(this::toDto)
                .toList();
    }

    public long getUnreadCount() {
        return notificationRepository.countByReadFalse();
    }

    @Transactional
    public NotificationDto markAsRead(Long id) {
        Notification notification = notificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        notification.setRead(true);
        return toDto(notificationRepository.save(notification));
    }

    @Transactional
    public void markAllAsRead() {
        notificationRepository.markAllAsRead();
    }

    private NotificationDto toDto(Notification n) {
        return new NotificationDto(
                n.getId(),
                n.getType().name(),
                n.getTitle(),
                n.getMessage(),
                n.isRead(),
                n.getRelatedEntityType(),
                n.getRelatedEntityId(),
                n.getCreatedAt()
        );
    }
}
