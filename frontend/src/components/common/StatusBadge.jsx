import React from 'react';
import { Clock, CheckCircle2, XCircle, AlertTriangle, Ban } from 'lucide-react';

const StatusBadge = ({ status }) => {
  const normStatus = (status || 'pending').toLowerCase();

  switch (normStatus) {
    case 'approved':
      return (
        <span className="badge badge-approved">
          <CheckCircle2 size={12} /> Approved
        </span>
      );
    case 'rejected':
      return (
        <span className="badge badge-rejected">
          <XCircle size={12} /> Rejected
        </span>
      );
    case 'escalated':
      return (
        <span className="badge badge-escalated">
          <AlertTriangle size={12} /> Escalated (L2)
        </span>
      );
    case 'cancelled':
      return (
        <span className="badge badge-cancelled">
          <Ban size={12} /> Cancelled
        </span>
      );
    case 'pending':
    default:
      return (
        <span className="badge badge-pending">
          <Clock size={12} /> Pending Review
        </span>
      );
  }
};

export default StatusBadge;
