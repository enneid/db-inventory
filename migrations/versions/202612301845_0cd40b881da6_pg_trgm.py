"""pg_trgm

Revision ID: 0cd40b881da6
Revises: 72b00c124738
Create Date: 2026-12-30 18:45:39.369165

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '0cd40b881da6'
down_revision = '72b00c124738'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # word_similarity() for app/libs/fuzzy_search.py; before PostgreSQL 13 only a superuser can create it
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")


def downgrade() -> None:
    op.execute("DROP EXTENSION IF EXISTS pg_trgm")
