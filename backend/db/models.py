
# backend/db/models.py
from sqlalchemy.orm import declarative_base, mapped_column
from sqlalchemy import Integer, Float, String, DateTime
from datetime import datetime

Base = declarative_base()

class FinancialRecord(Base):
    __tablename__ = 'financial_records'

    id = mapped_column(Integer, primary_key=True, index=True)
    category = mapped_column(String, index=True)  # income, expense, savings, debt, investment
    subcategory = mapped_column(String, nullable=True)
    amount = mapped_column(Float)
    currency = mapped_column(String, default='INR')
    note = mapped_column(String, nullable=True)
    timestamp = mapped_column(DateTime, default=datetime.utcnow, index=True)

    @staticmethod
    def from_dict(d):
        """
        Create a FinancialRecord from a dict used by uploads. If a 'timestamp' or 'date' is
        provided, attempt to parse; otherwise, default to now.
        """
        ts = None
        if 'timestamp' in d and d['timestamp']:
            try:
                ts = datetime.fromisoformat(str(d['timestamp']))
            except Exception:
                ts = None
        elif 'date' in d and d['date']:
            try:
                # Accept 'YYYY-MM-DD'
                dt = datetime.strptime(str(d['date']), "%Y-%m-%d")
                ts = dt
            except Exception:
                ts = None

        return FinancialRecord(
            category=str(d.get('category', 'expense')).lower(),
            subcategory=d.get('subcategory'),
            amount=float(d.get('amount', 0) or 0.0),
            currency=d.get('currency', 'INR'),
            note=d.get('note'),
            timestamp=ts or datetime.utcnow(),
        )
